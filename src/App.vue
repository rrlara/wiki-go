<template>
  <div id="app">

    <vue-progress-bar class="progress" v-show="showPreloader"></vue-progress-bar>

    <div class="searchingContainer" role="dialog" aria-modal="true" aria-label="Search" v-show="searching">
      <div class="closeContainer">
        <button class="searchButton" aria-label="Close search" @click="toggleSearch">
          <i class="fa fa-times" aria-hidden="true"></i>
        </button>
      </div>
      <search v-if="searching"></search>
    </div>

    <div class="shareContainer" role="dialog" aria-modal="true" aria-label="Share" v-show="showShare">
      <div class="closeContainer">
        <button class="searchButton" aria-label="Close share" @click="toggleShare">
          <i class="fa fa-times" aria-hidden="true"></i>
        </button>
      </div>
      <share></share>
    </div>

    <div class="favoritesContainer" role="dialog" aria-modal="true" aria-label="Favorites" v-show="showFavorites">
      <div class="closeContainer">
        <button class="searchButton" aria-label="Close favorites" @click="toggleFavorites">
          <i class="fa fa-times" aria-hidden="true"></i>
        </button>
      </div>
      <favorites></favorites>
    </div>

    <div class="modalContainer" role="dialog" aria-modal="true" aria-label="Article preview" v-show="showModalInfo">
      <div class="closeContainer">
        <button class="modalClose" aria-label="Close article" @click="closeArticle">
          <span></span><span></span>
        </button>
      </div>
      <div v-if="articleStatus" class="articleStatus" role="status">
        <p>{{articleStatus}}</p>
        <p v-if="articleFailed && fallback">
          <a :href="fallback" target="_blank" rel="noopener">Open on Wikipedia</a>
          <button @click="openRouteArticle">Retry</button>
        </p>
      </div>
      <modal v-if="showModalInfo && !articleStatus && activeCall.properties"></modal>
    </div>
    <router-view
      transition-mode="out-in"
      keep-alive>
    </router-view>
  </div>
</template>

<script>

import { toggleSearch, showModal, showModalImage, fecthFavorites, fecthRecentSearch, toggleFavorites, toggleShare,
  toggleSidebar, gotArticleOnLoad, cancelAreaRequest } from './vuex/actions'
import { loadArticle, validId } from './lib/article'
import search from './components/map-view/search'
import favorites from './components/map-view/favorites'
import share from './components/map-view/share'
import modal from './components/map-view/modal'

export default {
  name: 'Root',
  components: {search, modal, favorites, share},
  data() {
    return {articleStatus: '', articleFailed: false, lookup: 0}
  },
  vuex: {
    getters: {
      searching: state => state.isSearching,
      showSidebar: state => state.sidebarShow,
      showModalInfo: state => state.showModal,
      showModalImageInfo: state => state.showModalWithImage,
      showPreloader: state => state.showLoader,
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
      return ''
    },
    fallback() {
      const id = this.$route.query.article
      return validId(id) ? 'https://en.wikipedia.org/?curid=' + id : ''
    }
  },
  watch: {
    showPreloader(loading) {
      if (loading) this.$Progress.start()
      else this.$Progress.finish()
    },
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
    this.openRouteArticle()
  },
  beforeDestroy() {
    document.removeEventListener('keydown', this.onKey)
    this.lookup++
  },
  methods: {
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
      if (event.key === 'Escape') {
        if (this.showModalImageInfo) this.showModalImage()
        else if (this.showModalInfo) this.closeArticle()
        else if (this.searching) this.toggleSearch()
        else if (this.showShare) this.toggleShare()
        else if (this.showFavorites) this.toggleFavorites()
        else if (this.showSidebar) this.toggleSidebar()
      }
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

html,
body,
#app {
  width: 100%;
  height: 100%;
  overflow: hidden;
}

body{
  font-family: 'Raleway';
  margin: 0;
  padding: 0;
  overscroll-behavior: none;
}

button {
  cursor: pointer;
}

#app :focus-visible, #app .typeahead input:focus-visible {
  outline: 3px solid #0077bc;
  outline-offset: 2px;
  box-shadow: 0 0 0 3px white;
}

.articleStatus {
  max-width: 600px;
  margin: 32px auto;
  text-align: center;
}

.articleStatus button {
  margin: 15px;
}

.modalClose {
  padding: 0;
  border: none;
  background: transparent;
}

.modalClose span {
  left: 0;
}

.closeContainer .searchButton {
  background: #384647;
}

.homeContainer{
  top:0;
  bottom: 0;
  right:0;
  left: 0;
  position: absolute;
  z-index: 100;
  padding: 20px;
  overflow: auto;

}

.searchingContainer{

	top:0;
	bottom: 0;
	right:0;
	left: 0;
	position: absolute;
	/*background-color: gray;*/
	z-index: 100;
	padding: 20px;

}

.fade-transition {
  transition: opacity 0.4s ease;
}
.fade-enter, .fade-leave {
  opacity: 0;
}

.favoritesContainer{
  top:0;
  bottom: 0;
  right:0;
  left: 0;
  position: absolute;
  /*background-color: #fff;*/
  z-index: 100;
  padding: 20px;
  /*overflow: auto;*/
}

.ui-preloader-progressbar::before, .ui-preloader-progressbar::after {
    display: block;
    position: absolute;
    top: 0;
    z-index: 1;
    width: 0;
    height: 10px;
    background: #afa;
    -webkit-animation: ui-preloader-front linear 3s infinite;
    animation: ui-preloader-front linear 3s infinite;
    content: '';
}
.shareContainer{
  top:0;
  bottom: 0;
  right:0;
  left: 0;
  position: absolute;
  /*background-color: gray;*/
  z-index: 100;
  padding: 20px;
  /*overflow: auto;*/
}

.modalContainer{

  top:0;
  bottom: 0;
  right:0;
  left: 0;
  position: absolute;
  background-color: #ffffff;
  /*background-color: rgba(0,0,0,0.3);*/
  z-index: 100;
  padding: 20px;
  overflow: auto;
  /*color: #ffffff;*/
}

@media (min-width: 767px) {

  .searchingContainer{
    right: 80px;
    left: 80px;
  }
  .favoritesContainer{
    right: 80px;
    left: 80px;
  }
  .shareContainer{
    right: 80px;
    left: 80px;
  }
  /*.modalContainer{
    right: 80px;
    left: 80px;
  }*/
  .homeContainer{
    right: 80px;
    left: 80px;
  }
  
}

@media (min-width: 1023px) {

  .searchingContainer{
    right: 220px;
    left: 220px;
  }
  .favoritesContainer{
    right: 220px;
    left: 220px;
  }
  .shareContainer{
    right: 220px;
    left: 220px;
  }
  .homeContainer{
    right: 220px;
    left: 220px;
  }
  
}





.directionContainer{


  top:0;
  bottom: 0;
  right:0;
  left: 0;
  position: absolute;
  /*background-color: gray;*/
  z-index: 100;

}

.closeContainer{
	height: 35px;
      /*margin-top: 10px;*/
}

.modalClose {
    height: 25px;
    margin-top: 14px;
    width: 25px;
    position: relative;
    /*top: 50%;
    right: 0;*/
    float: right;
    transform: translate(0, -50%);
    z-index:9999999999;
}
.modalClose:hover {
    cursor: pointer;
}
.modalClose:hover span {
    /*background-color: black;*/
}
.modalClose span {
    position: absolute;
    Z-index: 1;
    width: 2px;
    height: 28px;
    top: -1px;
    margin-left: 12px;
    background-color: black;
    transition: all .12s linear;
    display: block;
}
.modalClose span:first-child {
    transform: rotate(45deg);
}
.modalClose span:last-child {
    transform: rotate(135deg);
}
.mapboxgl-ctrl-bottom-right {
    right: 0;
    bottom: 0;
    display: none;
}

.searchButton{
  position: absolute;
  top: 20px;
  right: 20px;
  z-index: 100;
  border-radius: 50%;
  width: 35px;
  height: 35px;
  /*background-color: #000; */
  background-color:rgba(192,192,192,0.3);
  border: 1px solid #fff;  
}
.searchButton i {
    left: 9px;
    position: absolute;
    font-size: 20px;
    top: 8px;
    color: #fff;
}
.searchButton button{
  background-color: #4fc08d !important;
}


.progress{
  top: 0px;
  z-index: 1;
  position: absolute;
}

</style>
