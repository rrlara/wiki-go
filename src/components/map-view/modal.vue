<template>
<div>

    <modalimage v-if="showModalImageInfo" :images="images"></modalimage>

    <div class="modal-full">
              <div class="modal-full-wrapper appear">
                  <div class="header">

                    <h3>{{activeCall.properties.label.value}}</h3>

                      <div v-if="currentImageUrl" style="min-height: 100px; position: relative;">
                        <button class="gallery" aria-label="Open photo gallery" @click="showModalImage()" v-show="images.length > 1">
                          <i class="fa fa-clone" aria-hidden="true"></i>
                        </button>
                        <button class="groupPager groupPagerPrev" aria-label="Previous record" @click="previousGroupedImage()" v-show="hasGroupedImages">
                          <i class="fa fa-chevron-left" aria-hidden="true"></i>
                        </button>
                        <button class="groupPager groupPagerNext" aria-label="Next record" @click="nextGroupedImage()" v-show="hasGroupedImages">
                          <i class="fa fa-chevron-right" aria-hidden="true"></i>
                        </button>
                        <span class="groupCounter" v-show="hasGroupedImages">{{groupedImageIndex + 1}} of {{groupedImages.length}}</span>
                        <img width="100%" style="max-width: none;" :src="currentImageUrl" :alt="activeCall.properties.label.value">
                      </div>
                  </div>
                  <slot name="content">

                      <mini :location="activeCall.geometry.coordinates" v-if="activeCall.geometry && !mapError"></mini>
                      <p class="articleActions">
                        <a aria-label="Share article on Twitter" :href="links.twitter" target="_blank" rel="noopener">
                          <i class="fa fa-twitter-square" aria-hidden="true"></i>
                        </a>
                        <button class="favoriteToggle" aria-label="Bookmark article" :aria-pressed="saved ? 'true' : 'false'" @click="toggleBookmark">
                          <i class="fa" :class="saved ? 'fa-bookmark hearColor' : 'fa-bookmark-o'" aria-hidden="true"></i>
                        </button>
                        <a aria-label="Share article on Facebook" :href="links.facebook" target="_blank" rel="noopener">
                          <i class="fa fa-facebook-square" aria-hidden="true"></i>
                        </a>
                      </p>
                      <p v-if="favoritesNotSaved" role="alert">Bookmark changes are temporary. Your browser could not save them.</p>
                      <p>
                        <button class="copy-btn" data-clipboard-target="#foo">
                            <img src="../../../static/clippy.svg" alt="Copy to clipboard" class="clippyImage">
                        </button>
                        <input id="foo" aria-label="Article link" readonly :value="getUrlToCopy">
                      </p>
                      <p>{{activeCall.properties.abstract.value}}</p>
                      <p><a :href="activeCall.properties.link.value" target="_blank" rel="noopener">Wikipedia link</a></p>
                  </slot>
              </div>
          </div>
</div>
</template>

<script>
import { saveToFavorites, deleteFavoriteByName, showModalImage } from '../../vuex/actions'
import { validId, mapUrl, shareLinks } from '../../lib/article'
import Mini from './mini'
import Clipboard from 'clipboard'
import Modalimage from './modalimage'

export default {
  components: { Mini, Modalimage },
  data() {
    return { groupedImageIndex: 0, images: [] }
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
    this._clipboard = new Clipboard(this.$el.querySelector('.copy-btn'))
    this.getListOfImages()
  },
  beforeDestroy() {
    if (this._clipboard) this._clipboard.destroy()
  },
  computed: {
    articleId() {
      const id = this.activeCall.properties.wikiPageID
      return id && id.value
    },
    saved() {
      return this.favoritesList.some(item => item.properties.idx === this.activeCall.properties.idx)
    },
    groupedImages() {
      const props = this.activeCall.properties
      return props.groupImages && props.groupImages.length ? props.groupImages : [props.image.value]
    },
    hasGroupedImages() {
      return this.groupedImages.length > 1
    },
    currentImageUrl() {
      const url = this.groupedImages[this.groupedImageIndex] || ''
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
    toggleBookmark() {
      if (this.saved) this.deleteFavoriteByName(this.activeCall.properties.idx)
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


<style lang="css">

.modal-full-wrapper{
  padding: 1rem 2rem;
  opacity: 0;
  background-color: #fff;
  max-width: 640px;
  margin: 0 auto;
  top:0px;
  bottom: 0px;
}
.modal-full-wrapper img{
  margin-top: 20px;
  margin-top: 20px;
  max-width: 400px;
  display: block; 
  margin-left: auto;
  margin-right: auto;
}





.modal-full-wrapper .full img{
  width: 100%
}

.modal-full-wrapper p{
    background: #fff;
    padding: 17px;
}

.modal-full-wrapper i{
    cursor: pointer;
}



.modal-full-header .header {
  padding: 20px 0px 20px 0px;
  position: relative;
  text-align: center;
}

.header {
    padding: 20px 0px 0px 0px
}

.header h3 {
  text-align: center;
  font-size: 20px;
  padding: 0px 50px;
}

.fullres{
  text-align: center;
  margin-top: 10px;
}

.hearColor{
  color: #4fc08d;
}

.appear{
  opacity: 1;
    /*@include transition (all 0.4s linear);
    /*transition: 0.4s -webkit-filter linear;*/
    transition: 0.4s opacity linear;
    -webkit-transition: 0.4s -webkit-opacity linear;
    -moz-transition: 0.4s -moz-opacity linear;
    -ms-transition: 0.4s -ms-opacity linear;
    -o-transition: 0.4s -o-opacity linear;
}

.clippyImage{
  height: 19px;
  margin-top: 0px !important;
  cursor: pointer;
}

#foo{
    width: 100%;
  }



 .modal-full-wrapper input {
    /*width: 100%;*/
    height: 20px;
    font-size: 16px;
    color: #2c3e50;
    line-height: 0.428571;
    box-shadow: inset 0 1px 4px rgba(0,0,0,.4);
    -webkit-gitbox-shadow: inset 0 1px 4px rgba(0,0,0,.4);
    -webkit-transition: border-color ease-in-out .15s,-webkit-box-shadow ease-in-out .15s;
    -webkit-transition: border-color ease-in-out .15s,box-shadow ease-in-out .15s;
    transition: border-color ease-in-out .15s,box-shadow ease-in-out .15s;
    font-weight: 300;
    padding: 14px 11px;
    border: none;
    border-radius: 6px;
    -webkit-border-radius: 6px;
    letter-spacing: 1px;
    box-sizing: border-box;
    top: -3px;
    position: relative;
}

.articleActions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 20px;
}

.articleActions a, .articleActions button, .modal-full-wrapper .gallery {
  padding: 5px;
  color: inherit;
  background: transparent;
  border: 0;
  font-size: inherit;
}

.modal-full-wrapper .gallery {
  font-size: 30px;
}

.modal-full-wrapper .copy-btn {

  width: 32px;
  margin-left: 46.5%;
  margin-bottom: 6px;
}


@media (max-width: 500px ) {
  .header {
    padding: 20px 0px 0px 0px;
  }
  .modal-full-wrapper{
    padding: 0px;
  }

  .modal-full-wrapper img{
    margin-top: 20px;
    margin-top: 20px;
    width: 100%;
    display: block; 
    margin-left: auto;
    margin-right: auto;
  }

  /*#foo{
    width: 100%
  }*/

}

.gallery{
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 10;
  font-size: 30px;
}

.gallery i{
  color: #fff;
  text-shadow: 1px 2px 3px #666;
}

.groupPager {
  position: absolute;
  top: 50%;
  z-index: 11;
  width: 38px !important;
  height: 38px;
  margin: 0 !important;
  border: 1px solid rgba(255,255,255,0.8);
  border-radius: 50%;
  background-color: rgba(0,0,0,0.35);
  color: #fff;
  transform: translateY(-50%);
}

.groupPagerPrev {
  left: 10px;
}

.groupPagerNext {
  right: 10px;
}

.groupCounter {
  position: absolute;
  right: 14px;
  bottom: 12px;
  z-index: 11;
  padding: 4px 8px;
  border-radius: 10px;
  background-color: rgba(0,0,0,0.45);
  color: #fff;
  font-size: 12px;
}






</style>
