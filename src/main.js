import Vue from 'vue'
import VueRouter from 'vue-router'
import VueResource from 'vue-resource'

import VueMoment from 'vue-moment'

import VueTouch from 'vue-touch'

import Vuex from 'vuex'

import App from './App.vue'

// import Home from './components/home/index.vue'

import Map from './components/map-view/index.vue'

// import Directions from './components/directions/index.vue'

import store from './vuex/store'

import VueProgressBar from 'vue-progressbar'


Vue.use(VueResource)
Vue.use(VueRouter)
Vue.use(require('vue-moment'))
Vue.use(VueTouch)


Vue.use(VueProgressBar, {
  color: '#009ACD',
  failedColor: 'red',
  height: '7px'
})




// Vue.config.debug = process.env.DEBUG_MODE



export var router = new VueRouter({
  // history: true
})

router.map({
  '/map': {
  	component: Map
  }
  // ,
  // '/directions': {
  // 	component: Directions,
  // 	name: 'directions'
  // }
  
})

router.redirect({
  '*': '/map'
})

// router.start(App, '#app')
router.start({
  store,
  components: { App }
}, '#app')


Vue.filter('replaceHttp', function (value) {
  return value ? value.replace(/^http:/, 'https:') : ''
})
