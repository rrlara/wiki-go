<template>
  <aside class="explorer glass" :class="{compact: !items.length, expanded: expanded}" aria-label="Explore articles">
    <div class="explorer-head">
      <div>
        <div class="eyebrow"><glyph name="map-pin"></glyph>{{region}}</div>
        <h1>{{headline}}</h1>
      </div>
      <button class="icon searchAgain" aria-label="Clear article results" title="Clear places" @click="resetWikiData()"><glyph name="x"></glyph></button>
      <button class="icon mobileExpand" v-if="items.length" :aria-label="expanded ? 'Minimize places' : 'Expand places'" @click="expanded = !expanded">
        <glyph :name="expanded ? 'chevron-down' : 'chevron-up'"></glyph>
      </button>
    </div>
    <div class="listbar" v-if="items.length">
      <span>{{items.length}} {{items.length === 1 ? 'place' : 'places'}}</span>
      <div class="modes" role="group" aria-label="Card layout">
        <button :aria-pressed="!grid ? 'true' : 'false'" @click="grid = false" aria-label="List view" title="List view"><glyph name="list"></glyph>List</button>
        <button :aria-pressed="grid ? 'true' : 'false'" @click="grid = true" aria-label="Grid view" title="Grid view"><glyph name="layout-grid"></glyph>Grid</button>
      </div>
    </div>
    <p role="alert" class="temp" v-if="temporary">Changes are saved for this session only.</p>
    <div class="cards" id="mobile-list-view" :class="{grid: grid}" v-if="items.length">
      <article v-for="item in items" class="card" id="mobile-{{item.properties.idx}}" :class="{activeMobile: activeCall === item}">
        <button class="selectCard" :title="'Show ' + item.properties.idx + ' on map'" :aria-label="'Show on map: ' + item.properties.idx" @click="select(item)">
          <glyph name="landmark"></glyph>
          <img v-if="thumb(item)" :src="thumb(item)" loading="lazy" @error="$event.target.hidden = true" alt="">
          <span class="groupBadge" v-if="item.properties.groupCount > 1"><glyph name="images"></glyph>{{item.properties.groupCount}}</span>
        </button>
        <button class="desktopViewButton" :aria-label="'View article: ' + item.properties.idx" @click="openArticle(item)">
          <span class="title">{{item.properties.idx}}</span>
          <span class="subtitle">{{detail(item)}}<glyph v-if="foundMe && item.geometry" name="navigation" :style="{transform: bearing(item)}"></glyph></span>
        </button>
        <button class="icon quickSave" :aria-pressed="saved(item) ? 'true' : 'false'" :aria-label="'Save ' + item.properties.idx" :title="saved(item) ? 'Remove bookmark' : 'Save place'" @click="bookmark(item)">
          <glyph name="bookmark"></glyph>
        </button>
      </article>
    </div>
    <p class="empty" v-else>No articles here. Try a wider area.</p>
  </aside>
</template>
<script>
import {updateActiveCall, showModal, saveToFavorites, deleteFavoriteByName, resetWikiData} from '../../vuex/actions'
import {validId} from '../../lib/article'
import {samePlace} from '../../lib/places'
import Distance from '../../lib/Distance'

export default {
  name: 'List',
  data() { return {grid: false, expanded: false} },
  vuex: {
    getters: {
      myLocation: state => state.myLocation,
      foundMe: state => state.foundMe,
      items: state => state.publicCalls ? state.publicCalls.features : [],
      featured: state => state.featured,
      areaName: state => state.areaName,
      activeCall: state => state.activeCall,
      favorites: state => state.favoritesList,
      temporary: state => state.favoritesNotSaved
    },
    actions: {updateActiveCall, showModal, saveToFavorites, deleteFavoriteByName, resetWikiData}
  },
  computed: {
    region() {
      if (this.featured) return 'California, USA'
      if (this.areaName) return this.areaName.split(', ').slice(1).join(', ') || 'Map area'
      return 'Wikipedia'
    },
    headline() {
      return this.featured ? 'San Francisco' : this.areaName.split(',')[0] || 'Explore nearby'
    }
  },
  methods: {
    select(item) {
      this.expanded = false
      this.updateActiveCall(item)
      this.$emit('locate', item)
    },
    thumb(item) {
      const thumb = item.properties.thumbnail
      return thumb && thumb.value.replace(/^http:/, 'https:')
    },
    detail(item) {
      const p = item.properties
      if (this.foundMe && item.geometry) {
        const [lng, lat] = item.geometry.coordinates
        const miles = Distance.calulateDistances(lat, lng, this.myLocation.latitude, this.myLocation.longitude)
        return miles < 0.2 ? Math.round(miles * 5280) + ' ft away' : miles.toFixed(1) + ' mi away'
      }
      if (p.kind) return p.kind
      return p.abstract.value || 'Wikipedia article'
    },
    bearing(item) {
      const rad = Math.PI / 180
      const [lng, lat] = item.geometry.coordinates
      const a = this.myLocation.latitude * rad
      const b = lat * rad
      const delta = (lng - this.myLocation.longitude) * rad
      const y = Math.sin(delta) * Math.cos(b)
      const x = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(delta)
      return 'rotate(' + (Math.atan2(y, x) / rad - 45) + 'deg)'
    },
    saved(item) { return this.favorites.some(fav => samePlace(item, fav)) },
    bookmark(item) {
      if (this.saved(item)) this.deleteFavoriteByName(item)
      else this.saveToFavorites(item)
    },
    openArticle(item) {
      this.updateActiveCall(item)
      const id = item.properties.wikiPageID
      if (id && validId(id.value)) this.$route.router.go({path: '/map', query: {article: id.value}})
      else this.showModal(true)
    }
  }
}
</script>
