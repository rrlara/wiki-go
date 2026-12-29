<template>
  <div class="modal" role="dialog" aria-modal="true" aria-label="Photo gallery" @click.self="showModalImage()">
    <button class="icon galleryClose" aria-label="Close gallery" @click="showModalImage()"><glyph name="x"></glyph></button>
    <div class="imageIndex">{{current + 1}} of {{images.length}}</div>
    <button class="icon prev" aria-label="Previous photo" @click="step(-1)" v-if="images.length > 1"><glyph name="chevron-left"></glyph></button>
    <button class="icon next" aria-label="Next photo" @click="step(1)" v-if="images.length > 1"><glyph name="chevron-right"></glyph></button>
    <img v-if="!failed" :src="images[current]" alt="Article photograph" @error="failed = true">
    <p v-else>Photo unavailable</p>
  </div>
</template>
<script>
import {showModalImage} from '../../vuex/actions'
export default {
  props: ['images'],
  data() { return {current: 0, failed: false} },
  vuex: {actions: {showModalImage}},
  ready() { document.addEventListener('keydown', this.onKey) },
  beforeDestroy() { document.removeEventListener('keydown', this.onKey) },
  methods: {
    step(direction) {
      this.failed = false
      this.current = (this.current + direction + this.images.length) % this.images.length
    },
    onKey(event) {
      if (event.key === 'ArrowRight') this.step(1)
      if (event.key === 'ArrowLeft') this.step(-1)
    }
  }
}
</script>
