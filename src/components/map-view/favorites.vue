<template>


    
<div class="favorites clearfix">

    <div v-show="!mapError" class="favMapWrapper" :class="{activeMap: activeFavMap && hasItems}">
      <div id="favMap"></div>
    </div>

    <div class="textContainer">
      <span class="previousPlaceText">Favorites</span>
      <button v-if="hasItems" class="clearAll" @click="clearAllFavorite(), deleteFav()">Clear all</button>
    </div>
    <div class="favListContainer">
      <p role="alert" v-if="favoritesNotSaved">Bookmark changes are temporary. Your browser could not save them.</p>
      <ul v-show="hasItems">
          <li v-for="item in favList" :class="activeClass(item)"
            v-touch:swipe="deleteFavorite($index), deleteFav()"
            v-touch-options:swipe="{ direction: 'horizontal' }">
              <button class="name" @click="makeFavMapActive(), hit(item)" :disabled="!!mapError || !item.geometry">{{item.properties.label.value}}</button>
              <span class="screen-name"><a :href="item.properties.link.value" target="_blank" rel="noopener">Wikipedia link</a> <span v-if="foundMe && item.geometry" class="distIndicator">{{updateDistances(item)}} away</span></span>
              <button class="close-name" :aria-label="'Delete ' + item.properties.label.value" @click="deleteFavorite($index), deleteFav()">Delete</button>
          </li>
      </ul>
    </div>

</div>


</template>
<script>

import {deleteFavorite, clearAllFavorite} from '../../vuex/actions'
import Distance from '../../lib/Distance'

let favMap

export default {
  name: 'Favorites',
  vuex: {
    getters: {
      favoritesList: state => state.favoritesList,
      favoritesNotSaved: state => state.favoritesNotSaved,
      mapError: state => state.mapError,
      myLocation: state => state.myLocation,
      foundMe: state => state.foundMe
    },
    actions: {deleteFavorite, clearAllFavorite}
  },
  beforeDestroy() {
    if (favMap) favMap.remove()
    favMap = null
  },
  data() {
    return {activeFavMap: false, activeFav: null}
  },
  watch: {
    activeFav() {
      this.drawFavorite()
    }
  },
  methods: {
    drawFavorite() {
      if (!favMap || !this._styleReady) return
      const source = favMap.getSource('favPoint')
      if (!this.activeFav || !this.activeFav.geometry) {
        source.setData({type: 'FeatureCollection', features: []})
        return
      }
      const point = this.activeFav.geometry
      source.setData(point)
      favMap.panTo(point.coordinates)
    },
    updateDistances(fav) {
      const [longitude, latitude] = fav.geometry.coordinates
      return Distance.getDistances({latitude, longitude}, this.myLocation) + ' mi'
    },
    deleteFav() {
      this.activeFav = null
    },
    activeClass(fav) {
      return {active: this.activeFav === fav}
    },
    hit(fav) {
      this.activeFav = fav
    },
    makeFavMapActive (){
      if (this.mapError || !window.mapboxgl) return
      if (!favMap) {
        try {
          favMap = new mapboxgl.Map({
            container: 'favMap',
            style: 'mapbox://styles/mapbox/light-v9',
            center: [-122.8, 47.6],
            zoom: 10
          })
        } catch (error) {
          return
        }
        favMap.dragRotate.disable()
        favMap.touchZoomRotate.disableRotation()
        favMap.on('style.load', () => {
          favMap.addSource('favPoint', {
            type: 'geojson', data: {type: 'FeatureCollection', features: []}
          })
          favMap.addLayer({
            id: 'favPoint', source: 'favPoint', type: 'circle',
            paint: {'circle-radius': 7, 'circle-color': '#4fc08d'}
          })
          this._styleReady = true
          this.drawFavorite()
        })
      }
      this.activeFavMap = true
      this.$nextTick(() => favMap.resize())
    }
  },
  computed: {
    favList() {
      return this.favoritesList
    },
    hasItems() {
      return this.favoritesList.length > 0
    }
  }
}
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style lang="css">

.favMapWrapper{
  height: 0px;
  width: 100%;
  background-color: gray;
  overflow: auto;
  position: relative;
  margin-top: 10px;
  box-shadow: 0 0 10px rgba(0,0,0, 0.25);
  -webkit-transition: height .8s cubic-bezier(0.25, .8, .25, 1);
    -moz-transition: height .8s cubic-bezier(0.25, .8, .25, 1);
    -o-transition: height .8s cubic-bezier(0.25, .8, .25, 1);
    transition: height .8s cubic-bezier(0.25, .8, .25, 1);
}

.activeMap{
  height: 150px;
  -webkit-transition: height .8s cubic-bezier(0.25, .8, .25, 1);
    -moz-transition: height .8s cubic-bezier(0.25, .8, .25, 1);
    -o-transition: height .8s cubic-bezier(0.25, .8, .25, 1);
    transition: height .8s cubic-bezier(0.25, .8, .25, 1);
}

#favMap{
  height: 150px !important;
  width: 100% !important;
  position: relative;
}


.favorites {
  position: relative;
  height: calc(100% - 35px);
}

.favListContainer{
  height: calc(100% - 207px);
  overflow: auto;
}


.fa-times {
  cursor: pointer;
}

.favorites .delete i{
  position: relative;
  right: -4px;
  top: -30px
}


.favorites i {
  float: right;
  position: relative;
  padding: 4px;
  top: 34px;
  right: 25px;
  opacity: 0.4;
}

.favorites ul {
  position: relative;
  padding: 0;
  margin-top: 8px;
  min-width: 100%;
  background-color: #fff;
  list-style: none;
  border-radius: 4px;
  box-shadow: 0 0 10px rgba(0,0,0, 0.25);
  z-index: 1000;
}

.favorites li {
  padding: 10px 16px;
  border-bottom: 1px solid #ccc;
  cursor: pointer;
}

.favorites li:first-child {
  border-radius: 4px 4px 0 0;
}

.favorites li:last-child {
  border-radius: 0 0 4px 4px;
  border-bottom: 0;
}

.favorites span {
  display: block;
  color: #2c3e50;
}

.favorites .active {
  background-color: #4fc08d;
}

.favorites .active span {
  color: white;
}

.favorites button {
  border: 0;
  background: transparent;
  text-align: left;
  padding: 0;
  color: inherit;
  font: inherit;
}

.favorites .name {
  width: 100%;

  font-weight: 700;
  font-size: 18px;
}

.favorites .screen-name {
  font-style: italic;
}

.favorites .close-name {
  margin-top: 10px;
}


.textContainer{
  height: 36px;
}

.previousPlaceText{
  padding: 5px;
  float: left;
  color: #000 !important;
}

.clearAll{
  float: right;
  padding: 5px;
    color: #fff !important;

}

.delete{
  /*position: absolute;*/
  right: 5px;
  top: 20px;
}









</style>
