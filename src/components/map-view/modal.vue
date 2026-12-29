<template>
  <div class="modal-full">
    <modalimage v-if="showModalImageInfo" :images="slides"></modalimage>
    <article class="reader">
      <div class="heroPhoto" v-if="currentImageUrl && (!failed || hasGroupedImages)">
        <img v-if="!failed" :src="currentImageUrl" :alt="activeCall.properties.idx" @error="failed = true">
        <glyph v-else name="image-off"></glyph>
        <button class="gallery icon" aria-label="Open photo gallery" @click="showModalImage()" v-show="!failed"><glyph name="expand"></glyph></button>
        <button class="groupPager icon groupPagerPrev" aria-label="Previous record" @click="previousGroupedImage()" v-show="hasGroupedImages"><glyph name="chevron-left"></glyph></button>
        <button class="groupPager icon groupPagerNext" aria-label="Next record" @click="nextGroupedImage()" v-show="hasGroupedImages"><glyph name="chevron-right"></glyph></button>
        <span class="groupCounter" v-if="hasGroupedImages">{{groupedImageIndex + 1}} of {{groupedImages.length}}</span>
      </div>
      <div class="readerBody">
        <div class="eyebrow"><glyph name="book-open"></glyph>Wikipedia</div>
        <h3>{{activeCall.properties.label.value}}</h3>
        <div class="articleActions">
          <button class="favoriteToggle" :aria-pressed="saved ? 'true' : 'false'" @click="toggleBookmark"><glyph name="bookmark"></glyph>{{saved ? 'Saved' : 'Save'}}</button>
          <button class="copy-btn" @click="copy"><glyph :name="copyStatus === 'Link copied' ? 'check' : 'link-2'"></glyph>{{copyStatus === 'Link copied' ? copyStatus : 'Copy link'}}</button>
          <a class="icon" aria-label="Share article on Twitter" title="Twitter" :href="links.twitter" target="_blank" rel="noopener"><glyph name="twitter"></glyph></a>
          <a class="icon" aria-label="Share article on Facebook" title="Facebook" :href="links.facebook" target="_blank" rel="noopener"><glyph name="facebook"></glyph></a>
        </div>
        <div v-if="favoritesNotSaved" role="alert">Your bookmark changes are only saved for this session.</div>
        <div v-show="copyStatus && copyStatus !== 'Link copied'">
          <p>{{copyStatus}}</p><input id="foo" readonly :value="getUrlToCopy" @focus="$event.target.select()" aria-label="Article link">
        </div>
        <p class="abstract">{{description || activeCall.properties.abstract.value || activeCall.properties.kind || (reading ? 'Loading summary...' : 'Read the full article on Wikipedia.')}}</p>
        <a class="wikiLink" :href="activeCall.properties.link.value" target="_blank" rel="noopener">Read on Wikipedia <glyph name="arrow-up-right"></glyph></a>
        <mini :location="activeCall.geometry.coordinates" v-if="activeCall.geometry && !mapError"></mini>
      </div>
    </article>
  </div>
</template>
<script>
import { saveToFavorites, deleteFavoriteByName, showModalImage } from '../../vuex/actions'
import { validId, mapUrl, shareLinks, loadArticle, copyLink } from '../../lib/article'
import Mini from './mini'
import {samePlace} from '../../lib/places'
import Modalimage from './modalimage'

export default {
  components: { Mini, Modalimage },
  data() {
    return { groupedImageIndex: 0, images: [], description: '', readerPhoto: '', resolvedId: '', failed: false, copyStatus: '', reading: false }
  },
  vuex: {
    getters: {
      showModalImageInfo: state => state.showModalWithImage,
      activeCall: state => state.activeCall,
      favoritesList: state => state.favoritesList,
      favoritesNotSaved: state => state.favoritesNotSaved,
      mapError: state => state.mapError
    },
    actions: { saveToFavorites, deleteFavoriteByName, showModalImage }
  },
  ready() {
    this.getListOfImages()
    const props = this.activeCall.properties
    const match = props.link.value.match(/\/wiki\/(.+)$/)
    let title
    if (!validId(this.articleId)) {
      if (!match) return
      try { title = decodeURIComponent(match[1]) } catch (error) { return }
    } else if (props.abstract.value.length >= 140) return

    this.reading = true
    loadArticle(this.articleId, title).then(article => {
      this.description = article.properties.abstract.value
      this.readerPhoto = article.properties.image.value
      if (!validId(this.articleId)) {
        this.resolvedId = article.properties.wikiPageID.value
        this.getListOfImages()
      }
      this.reading = false
    }, () => { this.reading = false })
  },
  watch: {
    currentImageUrl() { this.failed = false }
  },
  computed: {
    slides() {
      return [this.currentImageUrl].concat(this.images.filter(src => src !== this.currentImageUrl))
    },
    articleId() {
      const id = this.activeCall.properties.wikiPageID
      return this.resolvedId || (id && id.value)
    },
    saved() {
      return this.favoritesList.some(item => samePlace(item, this.activeCall))
    },
    groupedImages() {
      const props = this.activeCall.properties
      return props.groupImages && props.groupImages.length ? props.groupImages : [props.image.value]
    },
    hasGroupedImages() {
      return this.groupedImages.length > 1
    },
    currentImageUrl() {
      const url = this.groupedImages[this.groupedImageIndex] || this.readerPhoto
      return url.replace(/^http:/, 'https:') + (url.indexOf('Special:FilePath/') !== -1 ? '?width=600' : '')
    },
    getUrlToCopy() {
      return validId(this.articleId) ? mapUrl(this.articleId) : this.activeCall.properties.link.value
    },
    links() {
      return shareLinks(this.getUrlToCopy, this.activeCall.properties.label.value)
    }
  },
  methods: {
    copy() {
      copyLink(this.$el.querySelector('#foo')).then(ok => {
        this.copyStatus = ok ? 'Link copied' : 'Select and copy the link below.'
      })
    },
    toggleBookmark() {
      if (this.saved) this.deleteFavoriteByName(this.activeCall)
      else this.saveToFavorites(this.activeCall)
    },
    previousGroupedImage() {
      this.groupedImageIndex = (this.groupedImageIndex + this.groupedImages.length - 1) % this.groupedImages.length
    },
    nextGroupedImage() {
      this.groupedImageIndex = (this.groupedImageIndex + 1) % this.groupedImages.length
    },
    getListOfImages() {
      const id = this.articleId
      if (!validId(id)) return
      this.$http.get('https://en.wikipedia.org/w/api.php', {
        action: 'parse', prop: 'images', pageid: id, format: 'json', origin: '*'
      }).then(response => {
        const data = response.data.parse
        if (!data || !Array.isArray(data.images) || id !== this.articleId) return
        this.images = data.images.filter(name => !/\.svg$/i.test(name)).map(name =>
          'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(name) + '?width=600')
      }, () => { /* The article remains readable without its gallery. */ })
    }
  }
}
</script>
