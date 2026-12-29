<template>
    
    <div class="typeahead">

    <input type="text" aria-label="Search location" placeholder="Search location..."
           v-model="query"
           @keydown.down.prevent="down"
           @keydown.up.prevent="up"
           @keydown.enter.prevent="hit()"
           @input="update | debounce 500"/>
    <i class="fa fa-spinner fa-spin" aria-label="Searching" v-if="loading"></i>
    <button class="clearQuery" aria-label="Clear search" v-if="query && !loading" @click="reset">
      <i class="fa fa-times" aria-hidden="true"></i>
    </button>
    <span class="previousPlaceText" v-if="!query && previousSearch.length">Previous locations</span>
    <p role="status" v-if="message">{{message}}</p>
    <ul v-if="query && items.length">
      <li v-for="item in items" :class="activeClass($index)">
        <button class="name" @click="selectItem(item)">{{item.place_name}}</button>
      </li>
    </ul>
    <ul v-if="!query && previousSearch.length">
      <li v-for="item in previousSearch">
        <button class="name" @click="hitPrevious(item)">{{item.name}}</button>
      </li>
    </ul>
  </div>
</template>

    <input type="text"
           placeholder="Search location..."
           autocomplete="off"
           v-model="query"
           @keydown.down="down"
           @keydown.up="up"
           @keydown.enter="hit"
           @keydown.esc="reset"
           @blur="resetLater"
           @input="update | debounce 500"/>

    <ul v-show="hasItems">
        <li v-for="item in items" :class="activeClass($index)" @click.prevent="selectItem(item)" @mousedown.prevent="selectItem(item)" @touchend.prevent="selectItem(item)" @mousemove="setActive($index)">
            <span class="name" v-text="item.place_name"></span>
            <span class="screen-name" >revelance: {{item.relevance}}</span>
        </li>
    </ul>
    <span class="previousPlaceText">Previous locations</span>
    <ul v-show="!hasItems">
        <!-- <span class="previousPlaceText">Previous places searched</span> -->
        <li v-for="item in previousSearch" @click.prevent="hitPrevious(item)" @mousedown.prevent="hitPrevious(item)" @touchend.prevent="hitPrevious(item)">
            <span class="name" v-text="item.name"></span>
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
    return {items: [], query: '', current: -1, loading: false, message: ''}
  },
  watch: {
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
      this.saveSearchPlace({name: item.place_name, geometry: item.geometry})
      this.searchChangeLocation(item.geometry)
    },
    hit() {
      const item = this.items[Math.max(0, this.current)]
      if (item) this.selectItem(item)
    },
    hitPrevious(item) {
      this.searchChangeLocation(item.geometry)
    },
    up () {
      if (this.current > 0)
        this.current--
      else if (this.current == -1)
        this.current = this.items.length - 1
      else
        this.current = -1
    },

    down () {
      if (this.current < this.items.length-1)
        this.current++
      else
        this.current = -1
    }
  }
}
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style lang="css">
.typeahead {
  position: relative;
  height: calc(100% - 35px);
  padding-top: 15px;
  display: flex;
  flex-direction: column;
  color: white;
}

.typeahead input {
  width: 100%;
  height: 34px;
  font-size: 16px;
  color: #2c3e50;
  line-height: 1.42857143;
  -webkit-box-shadow: inset 0 1px 4px rgba(0,0,0,.4);
  box-shadow: inset 0 1px 4px rgba(0,0,0,.4);
  -webkit-transition: border-color ease-in-out .15s,-webkit-box-shadow ease-in-out .15s;
  -o-transition: border-color ease-in-out .15s,box-shadow ease-in-out .15s;
  transition: border-color ease-in-out .15s,box-shadow ease-in-out .15s;
  font-weight: 300;
  padding: 22px 26px;
  border: none;
  border-radius: 22px;
  letter-spacing: 1px;
  -webkit-box-sizing: border-box;
  -moz-box-sizing: border-box;
  box-sizing: border-box;
}

.typeahead input:focus {
  border-color: #4fc08d;
  outline: 0;
  -webkit-box-shadow: inset 0 1px 1px rgba(0,0,0,.075),0 0 8px #4fc08d;
  box-shadow: inset 0 1px 1px rgba(0,0,0,.075),0 0 8px #4fc08d;
}

.fa-times {
  cursor: pointer;
}



.typeahead > i, .typeahead .clearQuery {
  position: absolute;
  top: 27px;
  right: 18px;
  background: transparent;
  color: #384647;
  border: none;
}

.typeahead ul {
  padding: 0;
  margin-top: 8px;
  width: 100%;
  min-height: 0;
  overflow-y: auto;
  touch-action: pan-y;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  background: white;
  border-radius: 4px;
  box-shadow: 0 0 10px rgba(0,0,0,0.25);
}

.typeahead li {
  border-bottom: 1px solid #ccc;
}

.typeahead li button {
  width: 100%;
  padding: 10px 16px;
  border: none;
  background: transparent;
  text-align: left;
  color: #2c3e50;
}

.typeahead li:first-child {
  border-radius: 4px 4px 0 0;
}

.typeahead li:last-child {
  border-radius: 0 0 4px 4px;
  border-bottom: 0;
}

.typeahead span {
  display: block;
  color: #2c3e50;
}

.typeahead .active {
  background-color: #3aa373;
}

.typeahead .active button {
  color: white;
}

.typeahead .name {
  font-weight: 700;
  font-size: 18px;
}

.typeahead .screen-name {
  font-style: italic;
}

.previousPlaceText{
  padding: 5px;
  color: #fff !important;
}







</style>
