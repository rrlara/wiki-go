<template>
  <main class="map-view" :class="{'map-unavailable': mapFailure, collapsed: collapsed, 'has-results': hasItems}">
    <div class="mast glass">
      <button class="menuButton brand" aria-label="About" title="About Leap Spot Leap" @click="toggleSidebar">
        <span class="brand-icon"><glyph name="compass"></glyph></span>
        <span class="wordmark">Leap Spot Leap</span>
      </button>
      <button class="searchButton rightIcons" aria-label="Search places" @click="toggleSearch" :disabled="!!mapFailure || mapHasNotLoaded">
        <glyph name="search"></glyph><span>Search places</span>
      </button>
      <div class="utilities glass">
        <button class="favoritesButton rightIcons" aria-label="Favorites" title="Saved places" @click="toggleFavorites">
          <glyph name="bookmark"></glyph><b v-if="favoritesList.length">{{favoritesList.length}}</b><span>Saved</span>
        </button>
        <button class="shareButton rightIcons" aria-label="Share" title="Share Leap Spot Leap" @click="toggleShare">
          <glyph name="share-2"></glyph>
        </button>
      </div>
    </div>
    <map v-show="!mapFailure" :collapsed="collapsed" @collapse="collapsed = !collapsed"></map>
    <button class="fold glass" v-if="!mapFailure && !mapHasNotLoaded && hasItems" @click="collapsed = !collapsed"
      :title="collapsed ? 'Show places' : 'Hide places'" :aria-label="collapsed ? 'Show places' : 'Hide places'">
      <glyph :name="collapsed ? 'panel-left-open' : 'panel-left-close'"></glyph>
    </button>
    <div class="notice glass" role="alert" v-if="message && !isSearching && !showModalInfo">
      <glyph name="circle-alert"></glyph>
      <span>{{message}}</span>
      <button class="icon" aria-label="Dismiss message" @click="dismiss"><glyph name="x"></glyph></button>
    </div>
    <div class="mapFailure glass" role="alert" v-if="mapFailure">
      <glyph name="map"></glyph>
      <p>{{mapFailure}}</p>
      <button class="primary" @click="retry"><glyph name="refresh-cw"></glyph>Retry</button>
    </div>
    <div class="spinner glass" role="status" v-if="mapHasNotLoaded">
      <glyph class="spin" name="loader-circle"></glyph>Loading map
    </div>
  </main>
</template>

<script>
import map from './map'
import {toggleError, toggleSidebar, toggleTooZoomedOut, toggleSearch, toggleFavorites,
  toggleShare, hideLocationError} from '../../vuex/actions'

export default {
  name: 'Explorer',
  components: {map},
  data() {
    return {collapsed: false}
  },
  vuex: {
    getters: {
      isSearching: state => state.isSearching,
      showModalInfo: state => state.showModal,
      showErrorMsg: state => state.showError,
      showTooZoomedOutMsg: state => state.showTooZoomedOut,
      showLocationError: state => state.showLocationError,
      locationErrorMessage: state => state.locationErrorMessage,
      mapHasNotLoaded: state => state.mapHasNotLoaded,
      mapFailure: state => state.mapError,
      favoritesList: state => state.favoritesList,
      hasItems: state => !!(state.publicCalls && state.publicCalls.features.length)
    },
    actions: {toggleError, toggleSidebar, toggleTooZoomedOut, toggleSearch, toggleFavorites,
      toggleShare, hideLocationError}
  },
  watch: {
    hasItems() { this.collapsed = false }
  },
  computed: {
    message() {
      if (this.showLocationError) return this.locationErrorMessage
      if (this.showErrorMsg && this.hasItems) return 'Some places could not load. Search this area again to retry.'
      if (this.showErrorMsg) return 'Could not load articles. Try searching this area again.'
      if (this.showTooZoomedOutMsg) return 'Zoom in or choose a city to find articles.'
      return ''
    }
  },
  methods: {
    dismiss() {
      if (this.showLocationError) this.hideLocationError()
      if (this.showErrorMsg) this.toggleError()
      if (this.showTooZoomedOutMsg) this.toggleTooZoomedOut()
    },
    retry() { window.location.reload() }
  }
}
</script>
