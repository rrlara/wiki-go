<template>
  <div class="typeahead">
    <div class="searchField">
      <glyph name="search"></glyph>
      <input type="text" aria-label="Search location" placeholder="Search cities and places" autocomplete="off"
             v-model="query" @keydown.down.prevent="down" @keydown.up.prevent="up"
             @keydown.enter.prevent="hit()" @input="update | debounce 300">
      <glyph class="spin" v-if="loading" name="loader-circle"></glyph>
      <button class="icon" aria-label="Clear search" v-if="query && !loading" @click="reset"><glyph name="x"></glyph></button>
    </div>
    <h3 v-if="!query">{{previousSearch.length ? 'Recent searches' : 'Explore a city'}}</h3>
    <p role="status" v-if="message">{{message}}</p>
    <ul v-if="places.length">
      <li v-for="item in places" :class="activeClass($index)">
        <button class="name" @click="selectItem(item)">
          <glyph :name="!query && previousSearch.length ? 'clock-3' : 'map-pin'"></glyph>
          <span>{{item.place_name || item.name}}</span>
          <glyph name="arrow-up-right"></glyph>
        </button>
      </li>
    </ul>
  </div>
</template>
<script>

import { searchChangeLocation, saveSearchPlace } from '../../vuex/actions'

export default {
  name: 'Search',
  vuex: {
    getters: { previousSearch: state => state.recentSearch },
    actions: {searchChangeLocation, saveSearchPlace}
  },
  data() {
    return {
      suggestions: [
        {name: 'San Francisco, California, USA', geometry: {coordinates: [-122.437, 37.796]}},
        {name: 'London, United Kingdom', geometry: {coordinates: [-0.128, 51.507]}},
        {name: 'Tokyo, Japan', geometry: {coordinates: [139.767, 35.681]}},
        {name: 'Mexico City, Mexico', geometry: {coordinates: [-99.133, 19.433]}}
      ],
      items: [], query: '', current: -1, loading: false, message: ''}
  },
  computed: {
    places() {
      return this.query ? this.items : this.previousSearch.length ? this.previousSearch.slice().reverse() : this.suggestions
    }
  },
  watch: {
    current(index) {
      const rows = this.$el.querySelectorAll('li')
      if (rows[index]) rows[index].scrollIntoView({block: 'nearest'})
    },
    query() {
      this.items = []
      this.current = -1
      this.message = ''
      this.loading = false
    }
  },
  methods: {
    update() {
      const query = this.query
      if (!query.trim()) return
      this.loading = true
      const src = 'https://api.mapbox.com/geocoding/v5/mapbox.places/'
      const url = src + encodeURIComponent(query) + '.json?types=place&autocomplete=true&access_token=pk.eyJ1IjoicnJsYXJhIiwiYSI6IjNjSlJmUkkifQ.PlJc5PGK-7-EDMmsfqYKfg'
      this.$http.get(url).then(response => {
        if (this.query !== query) return
        this.items = response.data.features.slice(0, 5)
        this.message = this.items.length ? '' : 'No matching places.'
        this.loading = false
      }, () => {
        if (this.query !== query) return
        this.loading = false
        this.message = 'Place search failed. Try again.'
      })
    },
    reset() {
      this.query = ''
      this.$el.querySelector('input').focus()
    },
    activeClass (index) {
      return {
        active: this.current == index
      }
    },

    selectItem(item) {
      const name = item.place_name || item.name
      this.saveSearchPlace({name, geometry: item.geometry})
      this.searchChangeLocation({name, coordinates: item.geometry.coordinates})
    },
    hit() {
      const item = this.places[Math.max(0, this.current)]
      if (item) this.selectItem(item)
    },
    up () {
      if (this.current > 0)
        this.current--
      else if (this.current == -1)
        this.current = this.places.length - 1
      else
        this.current = -1
    },

    down () {
      if (this.current < this.places.length-1)
        this.current++
      else
        this.current = -1
    }
  }
}
</script>
