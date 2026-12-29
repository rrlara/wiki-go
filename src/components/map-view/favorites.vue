<template>
  <div class="favorites">
    <h2>Saved places</h2>
    <p role="alert" v-if="favoritesNotSaved">Bookmark changes are temporary on this device.</p>
    <div class="blank" v-if="!hasItems"><glyph name="bookmark"></glyph><strong>No saved places yet</strong></div>
    <div class="savedTools" v-if="hasItems">
      <span>{{confirmClear ? 'Remove all saved places?' : favoritesList.length + ' saved'}}</span>
      <button v-if="!confirmClear" @click="confirmClear = true">Clear all</button>
      <button v-if="confirmClear" @click="confirmClear = false">Cancel</button>
      <button v-if="confirmClear" @click="clearAllFavorite(), deleteFav()">Remove all</button>
    </div>
    <div v-show="!mapError && activeFavMap && hasItems" id="favMap"></div>
    <ul v-if="hasItems">
      <li v-for="item in favList" :class="activeClass(item)">
        <button class="name" @click="makeFavMapActive(), hit(item)" :disabled="!!mapError || !item.geometry">
          <glyph name="map-pin"></glyph>
          <span>{{item.properties.label.value}}<small v-if="foundMe && item.geometry">{{updateDistances(item)}} away</small></span>
        </button>
        <button class="icon" title="Read article" :aria-label="'Read ' + item.properties.idx" @click="open(item)"><glyph name="book-open"></glyph></button>
        <button class="icon" title="Remove bookmark" :aria-label="'Remove ' + item.properties.idx" @click="deleteFavorite($index), deleteFav()"><glyph name="trash-2"></glyph></button>
      </li>
    </ul>
  </div>
</template>
<script>

import {validId} from '../../lib/article'
import {deleteFavorite, clearAllFavorite, toggleFavorites, updateActiveCall, showModal} from '../../vuex/actions'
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
    actions: {deleteFavorite, clearAllFavorite, toggleFavorites, updateActiveCall, showModal}
  },
  beforeDestroy() {
    if (favMap) favMap.remove()
    favMap = null
  },
  data() {
    return {confirmClear: false, activeFavMap: false, activeFav: null}
  },
  watch: {
    activeFav() {
      this.drawFavorite()
    }
  },
  methods: {
    open(item) {
      this.toggleFavorites()
      this.updateActiveCall(item)
      const id = item.properties.wikiPageID
      if (id && validId(id.value)) this.$route.router.go({path: '/map', query: {article: id.value}})
      else this.showModal(true)
    },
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
      this.confirmClear = false
      this.activeFavMap = false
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
