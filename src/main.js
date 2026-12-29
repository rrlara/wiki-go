import Vue from 'vue'
import VueRouter from 'vue-router'
import VueResource from 'vue-resource'
import App from './App.vue'
import MapView from './components/map-view/index.vue'
import store from './vuex/store'
import './lib/icons'

Vue.use(VueResource)
Vue.use(VueRouter)

export const router = new VueRouter()
router.map({'/map': {component: MapView}})
router.redirect({'*': '/map'})
router.start({store, components: {App}}, '#app')
