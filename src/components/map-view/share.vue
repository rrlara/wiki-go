<template>
  <div class="share">
    <h2>Share the atlas</h2>
    <div class="share-line">
      <input aria-label="Map link" readonly :value="url" @focus="$event.target.select()">
      <button class="primary" @click="copy"><glyph :name="copied ? 'check' : 'copy'"></glyph>{{copied ? 'Copied' : 'Copy'}}</button>
    </div>
    <p v-if="error" role="status">Copy the selected link manually.</p>
    <div class="networks">
      <a :href="links.twitter" target="_blank" rel="noopener"><glyph name="twitter"></glyph>Twitter</a>
      <a :href="links.facebook" target="_blank" rel="noopener"><glyph name="facebook"></glyph>Facebook</a>
    </div>
  </div>
</template>
<script>
import {mapUrl, shareLinks, copyLink} from '../../lib/article'
export default {
  name: 'Share',
  data() {
    return {url: mapUrl(), copied: false, error: false}
  },
  computed: {
    links() { return shareLinks(this.url, 'Explore Wikipedia on Leap Spot Leap') }
  },
  methods: {
    copy() {
      copyLink(this.$el.querySelector('input')).then(ok => {
        this.copied = ok
        this.error = !ok
      })
    }
  }
}
</script>
