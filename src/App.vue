<template>
  <div id="atlas">
    <div class="scrim" v-show="panel" @click.self="dismiss">
      <section class="dialog glass searchingContainer" role="dialog" aria-modal="true" aria-label="Search" v-show="searching">
        <button class="icon close" aria-label="Close search" @click="toggleSearch"><glyph name="x"></glyph></button>
        <search v-if="searching"></search>
      </section>
      <section class="dialog glass shareContainer" role="dialog" aria-modal="true" aria-label="Share" v-show="showShare">
        <button class="icon close" aria-label="Close share" @click="toggleShare"><glyph name="x"></glyph></button>
        <share v-if="showShare"></share>
      </section>
      <section class="dialog glass favoritesContainer" role="dialog" aria-modal="true" aria-label="Favorites" v-show="showFavorites">
        <button class="icon close" aria-label="Close favorites" @click="toggleFavorites"><glyph name="x"></glyph></button>
        <favorites v-if="showFavorites"></favorites>
      </section>
      <section class="dialog glass aboutContainer" role="dialog" aria-modal="true" aria-label="About" v-show="showSidebar">
        <button class="icon close" aria-label="Close about" @click="toggleSidebar"><glyph name="x"></glyph></button>
        <h2>Leap Spot Leap</h2>
        <p>A Wikipedia atlas by <a href="https://twitter.com/rrlara" target="_blank" rel="noopener">Rene Rodriguez</a>.</p>
        <p>Articles from <a href="https://en.wikipedia.org/" target="_blank" rel="noopener">Wikipedia contributors</a> and DBpedia. Wikipedia text is available under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
        <h3>San Francisco photography</h3>
        <ul class="credits">
          <li v-for="place in places">
            <a :href="'https://commons.wikimedia.org/wiki/File:' + place.file" target="_blank" rel="noopener">{{place.name}}</a>
            <span>{{place.artist}} &middot; <a :href="place.terms" target="_blank" rel="noopener">{{place.license}}</a></span>
          </li>
        </ul>
      </section>
      <section class="dialog glass modalContainer" role="dialog" aria-modal="true" aria-label="Article preview" v-show="showModalInfo">
        <button class="icon close modalClose" aria-label="Close article" @click="closeArticle"><glyph name="x"></glyph></button>
        <div v-if="articleStatus" class="articleStatus" role="status">
          <p>{{articleStatus}}</p>
          <p v-if="articleFailed && fallback">
            <a :href="fallback" target="_blank" rel="noopener">Open on Wikipedia</a>
            <button class="primary" @click="openRouteArticle">Retry</button>
          </p>
        </div>
        <modal v-if="showModalInfo && !articleStatus && activeCall.properties"></modal>
      </section>
    </div>
    <router-view keep-alive></router-view>
  </div>
</template>
<script>

import { toggleSearch, showModal, showModalImage, fecthFavorites, fecthRecentSearch, toggleFavorites, toggleShare,
  toggleSidebar, gotArticleOnLoad, cancelAreaRequest } from './vuex/actions'
import { loadArticle, validId } from './lib/article'
import { places } from './lib/places'
import search from './components/map-view/search'
import favorites from './components/map-view/favorites'
import share from './components/map-view/share'
import modal from './components/map-view/modal'

export default {
  name: 'Root',
  components: {search, modal, favorites, share},
  data() {
    return {places, articleStatus: '', articleFailed: false, lookup: 0}
  },
  vuex: {
    getters: {
      searching: state => state.isSearching,
      showSidebar: state => state.sidebarShow,
      showModalInfo: state => state.showModal,
      showModalImageInfo: state => state.showModalWithImage,
      showFavorites: state => state.showFavorites,
      showShare: state => state.showShare,
      activeCall: state => state.activeCall
    },
    actions: {
      toggleSearch, showModal, showModalImage, fecthFavorites, fecthRecentSearch, toggleFavorites,
      toggleShare, toggleSidebar, gotArticleOnLoad
    }
  },
  computed: {
    panel() {
      if (this.showModalImageInfo) return '.modalContainer .modal'
      if (this.showModalInfo) return '.modalContainer'
      if (this.searching) return '.searchingContainer'
      if (this.showFavorites) return '.favoritesContainer'
      if (this.showShare) return '.shareContainer'
      if (this.showSidebar) return '.aboutContainer'
      return ''
    },
    fallback() {
      const id = this.$route.query.article
      return validId(id) ? 'https://en.wikipedia.org/?curid=' + id : ''
    }
  },
  watch: {

    '$route.query.article': function () {
      this.openRouteArticle()
    },
    panel(next, previous) {
      if (next && !previous) this._opener = document.activeElement
      this.$nextTick(() => {
        if (!next) {
          if (this._opener && document.contains(this._opener)) this._opener.focus()
          return
        }
        const dialog = this.$el.querySelector(next)
        if (!dialog) return
        dialog.scrollTop = 0
        const reader = dialog.querySelector('.reader')
        if (reader && !previous) reader.scrollTop = 0
        const target = previous === '.modalContainer .modal' ? dialog.querySelector('.gallery')
          : dialog.querySelector(this.searching ? 'input' : 'button')
        if (target) target.focus()
      })
    }
  },
  created() {
    this.fecthFavorites()
    this.fecthRecentSearch()
  },
  ready() {
    document.addEventListener('keydown', this.onKey)
    // Some iOS web views ignore the viewport scale limit. Let Mapbox handle
    // touches first, then cancel only the browser's multi-touch default.
    this.$el.addEventListener('gesturestart', this.preventPageZoom, {passive: false})
    this.$el.addEventListener('gesturechange', this.preventPageZoom, {passive: false})
    this.$el.addEventListener('touchmove', this.preventPageZoom, {passive: false})
    this.openRouteArticle()
  },
  beforeDestroy() {
    document.removeEventListener('keydown', this.onKey)
    this.$el.removeEventListener('gesturestart', this.preventPageZoom)
    this.$el.removeEventListener('gesturechange', this.preventPageZoom)
    this.$el.removeEventListener('touchmove', this.preventPageZoom)
    this.lookup++
  },
  methods: {
    preventPageZoom(event) {
      if (event.type === 'touchmove' && event.touches.length < 2) return
      if (event.cancelable) event.preventDefault()
    },
    dismiss() {
      if (this.showModalImageInfo) this.showModalImage()
      else if (this.showModalInfo) this.closeArticle()
      else if (this.searching) this.toggleSearch()
      else if (this.showShare) this.toggleShare()
      else if (this.showFavorites) this.toggleFavorites()
      else if (this.showSidebar) this.toggleSidebar()
    },
    openRouteArticle() {
      const id = this.$route.query.article
      const request = ++this.lookup
      this.articleFailed = false
      if (id == null) {
        this.articleStatus = ''
        this.showModal(false)
        return
      }
      if (this.searching) this.toggleSearch()
      if (this.showSidebar) this.toggleSidebar()
      if (this.showFavorites) this.toggleFavorites()
      if (this.showShare) this.toggleShare()
      if (this.showModalImageInfo) this.showModalImage()
      this.showModal(true)
      const props = this.activeCall.properties
      if (validId(id) && props && props.wikiPageID && String(props.wikiPageID.value) === id) {
        this.articleStatus = ''
        return
      }
      cancelAreaRequest()
      if (!validId(id)) {
        this.articleStatus = 'This article link is invalid. Close the preview to explore the map.'
        return
      }
      this.articleStatus = 'Loading article...'
      loadArticle(id).then(article => {
        if (request !== this.lookup) return
        this.gotArticleOnLoad(article)
        this.articleStatus = ''
      }, () => {
        if (request !== this.lookup) return
        this.articleFailed = true
        this.articleStatus = 'We could not load this article. Try again or open it on Wikipedia.'
      })
    },
    closeArticle() {
      this.lookup++
      this.showModal(false)
      this.articleStatus = ''
      if (this.$route.query.article != null) this.$route.router.replace('/map')
    },
    onKey(event) {
      if (event.key === 'Escape') this.dismiss()
      if (event.key !== 'Tab' || !this.panel) return
      const dialog = this.$el.querySelector(this.panel)
      if (!dialog) return
      const controls = Array.from(dialog.querySelectorAll('input, button:not(:disabled), a[href]'))
        .filter(el => el.offsetWidth && el.tabIndex >= 0)
      if (!controls.length) return
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (!dialog.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault()
        if (event.shiftKey) last.focus()
        else first.focus()
      }
    }
  }
}
</script>

<style lang="css">
@import './atlas.css';
</style>
