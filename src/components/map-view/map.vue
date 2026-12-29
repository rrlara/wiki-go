<template>
  <section class="workspace" aria-label="Map explorer">
    <button class="locateMe glass tool" aria-label="Use my location" title="Use my location" @click="getMyLocation()" :disabled="locating || !readyForSearch">
      <glyph :class="{spin: locating}" :name="locating ? 'loader-circle' : 'locate-fixed'"></glyph>
    </button>
    <div id="findWikis" v-show="readyForSearch">
      <button class="primary find" :disabled="queued || loading" @click="getData">
        <glyph :name="queued || loading ? 'loader-circle' : 'scan-search'" :class="{spin: queued || loading}"></glyph>
        <span aria-live="polite">{{queued ? 'Moving to place' : loading ? 'Finding articles' : 'Search this area'}}</span>
      </button>
    </div>
    <div class="mapZoom glass">
      <button class="tool" aria-label="Zoom in" title="Zoom in" @click="zoom(1)" :disabled="!readyForSearch"><glyph name="plus"></glyph></button>
      <button class="tool" aria-label="Zoom out" title="Zoom out" @click="zoom(-1)" :disabled="!readyForSearch"><glyph name="minus"></glyph></button>
    </div>
    <button class="layerToggle glass tool" :aria-pressed="dark ? 'true' : 'false'" title="Toggle night map" aria-label="Night map" @click="toggleStyle" :disabled="!readyForSearch"><glyph name="layers"></glyph></button>
    <div id="map" class="map"></div>
    <list v-if="publicCalls && !collapsed" @locate="locateArticle"></list>
    <div v-if="!publicCalls && readyForSearch && !loading && !queued" class="placeHint glass">
      <glyph name="map-pin"></glyph><span>{{areaName || 'Map view'}}</span>
      <button @click="home" class="icon" aria-label="Explore San Francisco" title="Explore San Francisco"><glyph name="compass"></glyph></button>
    </div>
    <div class="photoLayer" v-show="readyForSearch">
      <button v-for="item in pins" class="photoPin" :class="{chosen: selected(item)}" @click="selectPin(item)"
        :aria-label="'Select ' + item.properties.idx" :title="item.properties.idx" tabindex="-1">
        <img :src="photo(item)" alt="" @error="hidePhoto($event)">
        <span v-if="selected(item)">{{item.properties.idx}}</span>
      </button>
    </div>
  </section>
</template>
<script>

import { clearAreaName, getWikiData, cancelAreaRequest, toggleSidebar, updateActiveCall,
  resetWikiData, mapLoaded, mapError, showHighlights, getMyLocation } from '../../vuex/actions'
import { launchView } from '../../lib/ls'
import list from './list'

const unavailable = 'The map could not load. Check your connection and try again.'

export default {
  name: 'Map',
  components: {list},
  props: ['collapsed'],
  data() {
    return {readyForSearch: false, queued: false, dark: false}
  },
  vuex: {
    getters: {
      locating: state => state.locating,
      areaName: state => state.areaName,
      myLocation: state => state.myLocation,
      publicCalls: state => state.publicCalls,
      showSidebar: state => state.sidebarShow,
      activeCall: state => state.activeCall,
      changeLocation: state => state.changeLocation,
      showModalInfo: state => state.showModal,
      loading: state => state.showLoader
    },
    actions: {clearAreaName, getWikiData, getMyLocation, showHighlights, toggleSidebar, updateActiveCall, resetWikiData, mapLoaded, mapError}
  },
  computed: {
    pins() {
      if (!this.publicCalls) return []
      return this.publicCalls.features.filter(item => this.photo(item)).slice(0, 16)
    }
  },
  watch: {
    showModalInfo(visible) {
      if (!visible) this.$nextTick(this.resizeSoon)
    },
    changeLocation(place) {
      this.moveTo({center: place.coordinates, zoom: 12, duration: 1250})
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
      this.moveTo({center, zoom: 12, duration: 1250})
    },
    pins() {
      this.$nextTick(this.positionPins)
    },
    publicCalls() {
      this.renderResults()
    },
    activeCall(item) {
      if (!this.readyForSearch || !item.geometry) return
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
        style: 'mapbox://styles/mapbox/light-v9',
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
      this.paintMap()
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
      circle('wiki-outer', {stops: [[10, 5], [12, 7], [14, 9]]}, '#ffffff', 0.95)
      circle('wiki', {stops: [[10, 3], [12, 4.5], [14, 6]]}, '#1479f4', 1)
      circle('wiki-outer-hl', 14, '#ffffff', 0.8, true)
      circle('wiki-hl', 10, '#4fc08d', 1, true)
    })
    map.on('load', () => {
      clearTimeout(this._startup)
      this.readyForSearch = true
      this.mapLoaded()
      this.resizeSoon()
      // A shared article and the map style can finish in either order.
      if (!this.publicCalls && !this.$route.query.article && (view.featured || this.isHome())) this.showHighlights()
      this.renderResults()
    })
    map.on('render', this.positionPins)
    this._popup = new mapboxgl.Popup({closeButton: false, closeOnClick: false})
    map.on('mousemove', event => {
      if (!this.publicCalls) return
      const article = this.atPoint(event.point)
      map.getCanvas().style.cursor = article ? 'pointer' : ''
      this._popup.remove()
      if (!article || this.pins.indexOf(article) !== -1) return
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
      if (this._queryView && this._queryView !== this.viewKey()) {
        cancelAreaRequest()
        this._queryView = null
      }
    })
    map.on('moveend', () => {
      // Mapbox 0.24 emits moveend on resize even during a flyTo animation.
      if (this._startingFlight || map.isEasing()) return
      if (this.queued) this.getData()
      const center = map.getCenter()
      if (this.areaName && this.changeLocation) {
        const point = map.project(this.changeLocation.coordinates)
        if (point.x < 0 || point.y < 0 || point.x > innerWidth || point.y > innerHeight) this.clearAreaName()
      }
      try {
        window.localStorage.setItem('launchLocation',
          [center.lat.toFixed(3), center.lng.toFixed(3), map.getZoom().toFixed(2)].join(','))
      } catch (error) {
        // Saving the viewport is optional.
      }
    })
  },
  methods: {
    isHome() {
      const center = this._map.getCenter()
      return Math.abs(center.lat - 37.796) < 0.075 && Math.abs(center.lng + 122.437) < 0.1 && this._map.getZoom() >= 10
    },
    home() {
      this.clearAreaName()
      this.showHighlights()
      const view = launchView(true)
      this.moveTo({center: view.center, zoom: view.zoom, duration: 1250})
    },
    offset() {
      return window.innerWidth >= 800 ? [185, 0] : [0, -68]
    },
    zoom(delta) { this._map.zoomTo(this._map.getZoom() + delta) },
    photo(item) {
      const thumb = item.properties.thumbnail
      return thumb && thumb.value.replace(/^http:/, 'https:')
    },
    selected(item) {
      return item === this.activeCall
    },
    hidePhoto(event) {
      event.target.parentNode.classList.add('unavailable')
    },
    positionPins() {
      if (!this._map || !this.$el) return
      const nodes = this.$el.querySelectorAll('.photoPin')
      const spots = []
      const distance = window.innerWidth < 800 ? 46 : 62
      const place = (item, i) => {
        const node = nodes[i]
        if (!node) return
        const p = this._map.project(item.geometry.coordinates)
        const crowded = spots.some(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < distance)
        node.hidden = crowded || p.x < 0 || p.y < 0 || p.x > innerWidth || p.y > innerHeight
        if (node.hidden) return
        spots.push(p)
        node.style.transform = 'translate3d(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px,0)'
      }
      const active = this.pins.indexOf(this.activeCall)
      if (active >= 0) place(this.activeCall, active)
      this.pins.forEach((item, i) => { if (i !== active) place(item, i) })
    },
    paintMap() {
      const map = this._map
      const palette = this.dark
        ? ['#263953', '#143052', '#26524a', '#455a73', '#374d65', '#becfe7', '#253951']
        : ['#eff3f6', '#98c7f6', '#b6e4cf', '#ffffff', '#d3dee9', '#48617d', '#f8fbff']
      map.getStyle().layers.forEach(layer => {
        const id = layer.id
        if (id === 'background') map.setPaintProperty(id, 'background-color', palette[0])
        if (id === 'water') map.setPaintProperty(id, 'fill-color', palette[1])
        if (/^(parks|national_park|landcover_wood|landcover_grass|pitch)$/.test(id)) {
          map.setPaintProperty(id, 'fill-color', palette[2])
        }
        // The light style inherits many street layers from a reference.
        if ((layer.type === 'line' || layer.ref) && /^(road|bridge|tunnel)/.test(id)) {
          map.setPaintProperty(id, 'line-color', palette[id.includes('case') ? 4 : 3])
        }
        if (layer.type === 'fill' && /^(building|industrial|aeroway-polygon|sand)$/.test(id)) {
          map.setPaintProperty(id, 'fill-color', palette[4])
        }
        if (layer.type === 'symbol' && layer.layout && layer.layout['text-field']) {
          map.setPaintProperty(id, 'text-color', palette[5])
          map.setPaintProperty(id, 'text-halo-color', palette[6])
        }
      })
    },
    toggleStyle() {
      this.dark = !this.dark
      this.paintMap()
    },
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
      // resize() fires moveend synchronously at the old center, before flyTo starts.
      this._startingFlight = true
      this.resizeSoon()
      this._map.flyTo(options)
      this._startingFlight = false
    },
    viewKey() {
      const center = this._map.getCenter()
      const canvas = this._map.getCanvas()
      return [center.lat.toFixed(6), center.lng.toFixed(6), this._map.getZoom().toFixed(4),
        canvas.clientWidth, canvas.clientHeight].join(',')
    },
    getData() {
      if (!this.readyForSearch || this.loading) return
      // The camera can still be travelling when Find first becomes visible.
      if (this._map.isEasing()) {
        this.queued = true
        return
      }
      this.queued = false
      if (this.publicCalls) this.resetWikiData()
      this._queryView = this.viewKey()
      this.getWikiData(this._map)
    },
    renderResults() {
      if (!this.readyForSearch) return
      const data = this.publicCalls
      this.$nextTick(this.positionPins)
      const map = this._map
      map.getSource('call-points').setData(data || {type: 'FeatureCollection', features: []})
      if (data && data.sharedArticle) {
        map.jumpTo({center: this.activeCall.geometry.coordinates, zoom: 14})
      }
      const selected = data && data.features.indexOf(this.activeCall) >= 0
      this.highlight(selected ? this.activeCall.properties.idx : '')
    },
    highlight(id) {
      this._popup.remove()
      this._map.setFilter('wiki-outer-hl', ['==', 'idx', id])
      this._map.setFilter('wiki-hl', ['==', 'idx', id])
    },
    atPoint(point) {
      if (!this.readyForSearch || !this.publicCalls) return
      const area = [[point.x - 4, point.y - 4], [point.x + 4, point.y + 4]]
      const hit = this._map.queryRenderedFeatures(area, {layers: ['wiki-outer']})[0]
      // Rendered properties are flattened by Mapbox. Use the original article.
      return hit && this.publicCalls.features.find(item => item.properties.idx === hit.properties.idx)
    },
    locateArticle(item) {
      this._map.panTo(item.geometry.coordinates, {offset: this.offset(), duration: 450})
    },
    selectPin(article) {
      if (this.collapsed) this.$emit('collapse')
      this.updateActiveCall(article)
      this.$nextTick(() => {
        this.positionPins()
        const card = document.getElementById('mobile-' + article.properties.idx)
        if (card) card.scrollIntoView({block: 'nearest', inline: 'center', behavior: 'smooth'})
      })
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
