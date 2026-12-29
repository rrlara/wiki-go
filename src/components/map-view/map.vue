<template>
  <div id="map" class="map" :class="{'sideBarActive': showSidebar}">
    <list></list>
    <div id="findWikis" class="findWikis" v-show="!publicCalls && !showSidebar && readyForSearch">
      <button class="ui-button ui-button-normal color-warning ui-button-raised" :disabled="queued || loading" @click="getData">
        <span class="ui-button-text" aria-live="polite">{{ queued ? 'MOVING TO LOCATION...' : loading ? 'FINDING ARTICLES...' : 'FIND WIKI ARTICLES IN THIS AREA' }}</span>
      </button>
    </div>
    <button class="searchAgain" aria-label="Clear article results" @click="resetWikiData()" v-show="publicCalls != null">
      <i class="fa fa-times" aria-hidden="true"></i>
    </button>
  </div>
</template>
<script>
import { getWikiData, cancelAreaRequest, toggleSidebar, updateActiveCall,
  resetWikiData, mapLoaded, mapError } from '../../vuex/actions'
import { launchView } from '../../lib/ls'
import list from './list'

const unavailable = 'The map could not load. Check your connection and try again.'

export default {
  name: 'Map',
  components: {list},
  data() {
    return {readyForSearch: false, queued: false}
  },
  vuex: {
    getters: {
      myLocation: state => state.myLocation,
      publicCalls: state => state.publicCalls,
      showSidebar: state => state.sidebarShow,
      activeCall: state => state.activeCall,
      changeLocation: state => state.changeLocation,
      showModalInfo: state => state.showModal,
      loading: state => state.showLoader
    },
    actions: {getWikiData, toggleSidebar, updateActiveCall, resetWikiData, mapLoaded, mapError}
  },
  watch: {
    showModalInfo(visible) {
      if (!visible) this.$nextTick(this.resizeSoon)
    },
    changeLocation(place) {
      this.moveTo({center: place.coordinates, zoom: 12})
    },
    myLocation(location) {
      if (!this.readyForSearch) return
      if (this._marker) this._marker.remove()
      const el = document.createElement('div')
      el.className = 'dot fill-orange'
      el.id = 'Dot'
      const center = [location.longitude, location.latitude]
      this._marker = new mapboxgl.Marker(el).setLngLat(center).addTo(this._map)
      this.resetWikiData()
      this.moveTo({center, zoom: 12, offset: [0, -100]})
    },
    publicCalls() {
      this.renderResults()
    },
    activeCall(item) {
      if (!this.readyForSearch || !item.geometry) return
      if (document.documentElement.clientWidth < 768 && !this.$route.query.article) {
        this._map.panTo(item.geometry.coordinates, {offset: [0, -100]})
      }
      this.highlight(item.properties.idx)
    }
  },
  ready() {
    if (!window.mapboxgl) {
      this.mapError(unavailable)
      return
    }
    const view = launchView()
    mapboxgl.accessToken = 'pk.eyJ1IjoicnJsYXJhIiwiYSI6IkplNEFnUVUifQ.e5zd5QyoERZ2IHX0EU5pwg'
    try {
      if (!mapboxgl.supported()) {
        this.mapError('This browser cannot display the map. Enable WebGL or try another browser.')
        return
      }
      this._map = new mapboxgl.Map({
        container: 'map',
        style: 'mapbox://styles/mapbox/dark-v9',
        center: view.center,
        zoom: view.zoom,
        maxBounds: [[-180, -85], [180, 85]]
      })
    } catch (error) {
      this.mapError(unavailable)
      return
    }

    const map = this._map
    this._startup = setTimeout(() => this.mapError(unavailable), 15000)
    map.on('error', () => {
      if (!this.readyForSearch && !this._styleReady) this.mapError(unavailable)
    })
    map.on('webglcontextlost', () => {
      this.mapError('The map lost its graphics connection. Reload to restore the map.')
    })
    map.on('webglcontextrestored', () => {
      if (this.readyForSearch) {
        this.mapLoaded()
        this.resizeSoon()
      }
    })
    map.dragRotate.disable()
    map.touchZoomRotate.disableRotation()
    map.getCanvas().setAttribute('aria-label', 'Map')
    map.getCanvas().addEventListener('touchmove', e => e.preventDefault(), {passive: false})
    window.addEventListener('resize', this.resizeSoon)
    window.addEventListener('orientationchange', this.resizeSoon)
    document.addEventListener('visibilitychange', this.resizeSoon)
    if (window.ResizeObserver) {
      this._observer = new ResizeObserver(this.resizeMap)
      this._observer.observe(document.getElementById('map'))
    }
    this.resizeSoon()

    map.on('style.load', () => {
      this._styleReady = true
      map.addSource('call-points', {
        type: 'geojson', data: {type: 'FeatureCollection', features: []}
      })
      const circle = (id, radius, color, opacity, highlighted) => {
        const layer = {
          id, type: 'circle', source: 'call-points',
          paint: {'circle-radius': radius, 'circle-color': color, 'circle-opacity': opacity}
        }
        if (highlighted) layer.filter = ['==', 'idx', '']
        map.addLayer(layer)
      }
      circle('wiki-outer', 10, '#ffffff', 0.1)
      circle('wiki', 5, '#ffffff', 1)
      circle('wiki-outer-hl', 14, '#ffffff', 0.8, true)
      circle('wiki-hl', 10, '#4fc08d', 1, true)
    })
    map.on('load', () => {
      clearTimeout(this._startup)
      this.readyForSearch = true
      this.mapLoaded()
      this.resizeSoon()
      // A shared article and the map style can finish in either order.
      this.renderResults()
    })
    this._popup = new mapboxgl.Popup({closeButton: false, closeOnClick: false})
    map.on('mousemove', event => {
      if (!this.publicCalls) return
      const article = this.atPoint(event.point)
      map.getCanvas().style.cursor = article ? 'pointer' : ''
      this._popup.remove()
      if (!article) return
      const label = document.createElement('div')
      label.textContent = article.properties.idx
      label.onclick = () => this.selectPin(article)
      this._popup.setLngLat(article.geometry.coordinates).setDOMContent(label).addTo(map)
    })
    map.on('click', event => {
      const article = this.atPoint(event.point)
      if (article) this.selectPin(article)
      if (this.showSidebar) this.toggleSidebar()
    })

    map.on('move', () => {
      // A drag or zoom invalidates the pending area, a same-size resize does not.
      if (this.loading && this._queryView !== this.viewKey()) cancelAreaRequest()
    })
    map.on('moveend', () => {
      // Mapbox 0.24 emits moveend on resize even during a flyTo animation.
      if (map.isEasing()) return
      if (this.queued) this.getData()
      const center = map.getCenter()
      try {
        window.localStorage.setItem('launchLocation',
          [center.lat.toFixed(3), center.lng.toFixed(3), map.getZoom().toFixed(2)].join(','))
      } catch (error) {
        // Saving the viewport is optional.
      }
    })
  },
  methods: {
    resizeMap() {
      if (this._map) this._map.resize()
    },
    resizeSoon() {
      this.resizeMap()
      clearTimeout(this._resize)
      this._resize = setTimeout(this.resizeMap, 450)
    },
    moveTo(options) {
      this.queued = false
      if (!this.readyForSearch) return
      this.resizeSoon()
      this._map.flyTo(options)
    },
    viewKey() {
      const center = this._map.getCenter()
      return [center.lat.toFixed(6), center.lng.toFixed(6), this._map.getZoom().toFixed(4)].join(',')
    },
    getData() {
      if (!this.readyForSearch || this.loading) return
      // The camera can still be travelling when Find first becomes visible.
      if (this._map.isEasing()) {
        this.queued = true
        return
      }
      this.queued = false
      this._queryView = this.viewKey()
      this.getWikiData(this._map)
    },
    renderResults() {
      if (!this.readyForSearch) return
      const data = this.publicCalls
      const map = this._map
      map.getSource('call-points').setData(data || {type: 'FeatureCollection', features: []})
      if (data && data.features.length === 1 && data.features[0] === this.activeCall) {
        map.jumpTo({center: this.activeCall.geometry.coordinates, zoom: 14})
        this.highlight(this.activeCall.properties.idx)
      } else {
        this.highlight('')
      }
    },
    highlight(id) {
      this._popup.remove()
      this._map.setFilter('wiki-outer-hl', ['==', 'idx', id])
      this._map.setFilter('wiki-hl', ['==', 'idx', id])
    },
    atPoint(point) {
      if (!this.readyForSearch || !this.publicCalls) return
      const hit = this._map.queryRenderedFeatures(point, {layers: ['wiki-outer']})[0]
      // Rendered properties are flattened by Mapbox. Use the original article.
      return hit && this.publicCalls.features.find(item => item.properties.idx === hit.properties.idx)
    },
    selectPin(article) {
      this.updateActiveCall(article)
      const card = document.getElementById('mobile-' + article.properties.idx)
      if (card) card.scrollIntoView({block: 'nearest', inline: 'center', behavior: 'smooth'})
    }
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.resizeSoon)
    window.removeEventListener('orientationchange', this.resizeSoon)
    document.removeEventListener('visibilitychange', this.resizeSoon)
    if (this._observer) this._observer.disconnect()
    clearTimeout(this._resize)
    clearTimeout(this._startup)
    cancelAreaRequest()
    if (this._map) {
      this._map.remove()
      this._map = null
    }
  }
}
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style lang="css">

.map-view #map {
    position: fixed;
    top: 0;
    left: 0;
    bottom:0;
    right:0;
    z-index: 0;
    margin-left: 0px;
    background-color: gray;
    -webkit-transition: margin-left .4s cubic-bezier(0.25, .8, .25, 1);
      -moz-transition: margin-left .4s cubic-bezier(0.25, .8, .25, 1);
      -o-transition: margin-left .4s cubic-bezier(0.25, .8, .25, 1);
      transition: margin-left .4s cubic-bezier(0.25, .8, .25, 1);
    touch-action: none;
    -ms-touch-action: none;
    overscroll-behavior: none;
}

.map-view #map .mapboxgl-canvas {
    touch-action: none;
    -ms-touch-action: none;
}

.map-view .sideBarActive{

      margin-left: 300px !important;
      -webkit-transition: margin-left .4s cubic-bezier(0.25, .8, .25, 1);
      -moz-transition: margin-left .4s cubic-bezier(0.25, .8, .25, 1);
      -o-transition: margin-left .4s cubic-bezier(0.25, .8, .25, 1);
      transition: margin-left .4s cubic-bezier(0.25, .8, .25, 1);

}

.findWikis{
    position: fixed;
    z-index: 100;
    width: 100%;
    bottom: 0px;
    left: 0px;
    -webkit-transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    -moz-transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    -o-transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    transition: left .4s cubic-bezier(0.25, .8, .25, 1);
}

.activeFindWikisButton {
  /*-webkit-transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    -moz-transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    -o-transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    left: 0px;*/
    display: none;

}

.findWikis button{
  margin: auto;
    width: 100%;
    position: relative;
    cursor: pointer;
    display: inline-block;
}

@media screen and (min-width: 768px) {

  .findWikis button{
    /*width: 350px;*/
    margin: auto 0;
    /*left: 0px;*/
  }

  /*.activeFindWikisButton {
  -webkit-transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    -moz-transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    -o-transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    transition: left .4s cubic-bezier(0.25, .8, .25, 1);
    left: 260px;
  }*/

  /*.findWikis{
    
    bottom: 100px;
    
  }*/
}

.findWikis .ui-button-text{
  font-size: 20px;
  color: #fff;
}
.findWikis button{
  background-color: #4fc08d !important;
  height: 50px;
}
.searchAgain{
  border: 0;
  position: absolute;
    bottom: 170px;
    left: 20px;
    z-index: 100;
    border-radius: 50%;
    width: 40px;
    height: 40px;
    background-color: #4fc08d;
  
}
.searchAgain i {
    left: 9px;
    position: absolute;
    font-size: 28px;
    top: 6px;
    color: #fff;
}

@media screen and (min-width: 568px) {

  .searchAgain{
      right: 265px;
    }

}




.searchAgain button{
  background-color: #4fc08d !important;
}

.dot {
  background: #009ACD;
  box-shadow: #009ACD 0 0 0 2px;
  border: 2px solid #ffffff;
  display: block;
  width: 14px;
  height: 14px;
  position: relative;
  text-align: center;
  -webkit-border-radius: 50%;
  border-radius: 50%;

  -webkit-animation:  pulse 1.5s;
  -moz-animation:     pulse 1.5s;
  -o-animation:       pulse 1.5s;
  -ms-animation:      pulse 1.5s;
  animation:          pulse 1.5s;

  -webkit-animation-iteration-count: infinite;
  -moz-animation-iteration-count: infinite;
  -o-animation-iteration-count: infinite;
  -ms-animation-iteration-count: infinite;
  animation-iteration-count: infinite;
}


@-webkit-keyframes pulse {
  0% {
    -webkit-box-shadow: 0 0 0 0 rgba(0, 154, 205, 0.8);
  }
  70% {
      -webkit-box-shadow: 0 0 0 20px rgba(0, 154, 205, 0);
  }
  100% {
      -webkit-box-shadow: 0 0 0 0 rgba(0, 154, 205, 0);
  }
}

@-o-keyframes pulse {
  0% {
    -o-box-shadow: 0 0 0 0 rgba(0, 154, 205, 0.8);
  }
  70% {
      -o-box-shadow: 0 0 0 20px rgba(0, 154, 205, 0);
  }
  100% {
      -o-box-shadow: 0 0 0 0 rgba(0, 154, 205, 0);
  }
}
@-ms-keyframes pulse {
  0% {
    -ms-box-shadow: 0 0 0 0 rgba(0, 154, 205, 0.8);
  }
  70% {
      -ms-box-shadow: 0 0 0 20px rgba(0, 154, 205, 0);
  }
  100% {
      -ms-box-shadow: 0 0 0 0 rgba(0, 154, 205, 0);
  }
}
@keyframes pulse {
  0% {
    -moz-box-shadow: 0 0 0 0 rgba(0, 154, 205, 0.8);
    box-shadow: 0 0 0 0 rgba(0, 154, 205, 0.4);
  }
  70% {
      -moz-box-shadow: 0 0 0 30px rgba(0, 154, 205, 0);
      box-shadow: 0 0 0 20px rgba(0, 154, 205, 0);
  }
  100% {
      -moz-box-shadow: 0 0 0 0 rgba(0, 154, 205, 0);
      box-shadow: 0 0 0 0 rgba(0, 154, 205, 0);
  }
}
#team-map .dot.fill-orange {  background: #f67e64; box-shadow: #f67e64 0 0 0 2px; }

</style>
