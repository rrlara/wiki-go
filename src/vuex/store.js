import Vue from 'vue'
import Vuex from 'vuex'

import VueResource from 'vue-resource'

import { samePlace } from '../lib/places'
import { readList, saveList } from '../lib/ls'

Vue.use(VueResource)
Vue.use(Vuex)

var SEARCHS_KEY = 'savedPlaces';
var FAVORITES = 'favorites'

const state = {
  myLocation: {},
  foundMe: false,
  locating: false,
  sidebarShow: false,
  isSearching: false,
  publicCalls: null,
  satellite: false,
  areaName: '',
  featured: false,
  activeCall: {},
  directionsMode: false,
  changeLocation: null,
  showModal: false,
  showModalWithImage: false,
  showLoader: false,
  recentSearch: [],
  favoritesList: [],
  favoritesNotSaved: false,
  showFavorites: false,
  showShare: false,
  showError: false,
  showTooZoomedOut: false,
  showLocationError: false,
  locationErrorMessage: '',
  mapHasNotLoaded: true,
  showHome: false,
  mapError: ''

}

const mutations = {

  MAP_ERROR (state, message) {
    state.mapHasNotLoaded = false
    state.mapError = message
  },

  TOGGLE_HOME (state) {
    state.showHome = !state.showHome;
  },
  MAP_LOADED (state) {
    state.mapError = ''
    state.mapHasNotLoaded = false;
  },
  TOGGLE_TOOZOOMEDOUT (state) {
    state.showTooZoomedOut = !state.showTooZoomedOut;
  },
  TOGGLE_ERROR (state) {
    state.showError = !state.showError;
  },
  HIDE_LOCATION_ERROR (state) {
    state.showLocationError = false;
    state.locationErrorMessage = '';
  },
  TOGGLE_SHARE (state) {
    state.sidebarShow = false
    state.showShare = !state.showShare;
  },
  CLEAR_ALL_FAVORITE (state) {
    state.favoritesList = []
    state.favoritesNotSaved = !saveList(FAVORITES, state.favoritesList)
  },
  DELETE_FAVORITE (state, index) {
    state.favoritesList.splice(index, 1)
    state.favoritesNotSaved = !saveList(FAVORITES, state.favoritesList)
  },
  DELETE_FAVORITE_NAME (state, name) {
    state.favoritesList = state.favoritesList.filter(item => !samePlace(item, name))
    state.favoritesNotSaved = !saveList(FAVORITES, state.favoritesList)
  },
  TOGGLE_FAVORITES (state) {
    state.sidebarShow = false
    state.showFavorites = !state.showFavorites
  },
  SAVE_TO_FAVORITES (state, fav) {
    state.favoritesList.push(fav)
    state.favoritesNotSaved = !saveList(FAVORITES, state.favoritesList)
  },
  FETCH_FAVORITES (state) {
    state.favoritesList = readList(FAVORITES).filter(item =>
      item && item.properties && item.properties.label && item.properties.link &&
      (item.geometry === null || (item.geometry && Array.isArray(item.geometry.coordinates))))
  },
  SAVE_SEARCH_PLACE (state, place) {
    state.recentSearch = state.recentSearch.filter(item => item.name !== place.name)
    if (state.recentSearch.length >= 5) state.recentSearch.shift()
    state.recentSearch.push(place)
    saveList(SEARCHS_KEY, state.recentSearch)
  },
  FETCH_RECENT_SEARCH (state) {
    state.recentSearch = readList(SEARCHS_KEY).filter(place =>
      place && place.name && place.geometry && Array.isArray(place.geometry.coordinates))
  },
  SHOW_LOADER (state) {
    state.showLoader = !state.showLoader;
  },
  SHOW_MODALIMAGE (state) {
    state.showModalWithImage = !state.showModalWithImage;
  },
  SHOW_MODAL (state, visible) {
    state.showModal = visible
    if (!visible) state.showModalWithImage = false
  },
  FILTER_CALLS (state, list) {
    // console.log("list: ", list);
  },
  SET_ACTIVE_CALL (state, call) {

    // if (!state.showModal){
      state.activeCall = call
    // }


    // var listMeta = document.getElementsByTagName('meta');

    // for (var i=0; i<listMeta.length; i++) { 
    //   if (listMeta[i].attributes[0].nodeValue) { 
    //      //make necessary changes
    //      if(listMeta[i].attributes[0].nodeValue == "og:image"){

    //       if (state.activeCall.properties.image){
    //         listMeta[i].attributes[1].nodeValue = state.activeCall.properties.image.value;
    //         //no need to continue loop after making changes.
    //         break;
    //       }
          
    //      }
         
    //   } 
    // } 
    
  },
  UPDATE_BASEMAP (state) {
    state.satellite = !state.satellite;
  },
  CLEAR_AREA_NAME (state) {
    state.areaName = ''
  },
  SEARCH_CHANGE_LOCATION (state, loc) {
    state.changeLocation = {coordinates: loc.coordinates.slice()}
    state.areaName = loc.name || ''
    state.showError = state.showTooZoomedOut = state.showLocationError = false

    state.isSearching = false;
  },
  GET_MY_LOCATION (state) {
    state.locating = true;
    state.showLocationError = false;
    state.locationErrorMessage = '';

    function show_location_error(message) {
      state.locationErrorMessage = message;
      state.showLocationError = true;
      state.locating = false;
    }

    if (!navigator.geolocation) {
      show_location_error("Location is not available in this browser. You can still search for a place instead.");
      return;
    }

    if (window.isSecureContext === false) {
      show_location_error("Location needs a secure connection. Open this site with HTTPS, or search for a place instead.");
      return;
    }

    function geo_success(position) {

            var self = this;

                    var loc = {
                        latitude: null,
                        longitude: null
                    }

                    loc.latitude = position.coords.latitude
                    loc.longitude = position.coords.longitude

                    //Mock Location
                    //47.603081,-122.3277441
                    // loc.latitude = 47.603081
                    // loc.longitude = -122.3277441



                    // console.log("log: ", loc);

                    state.areaName = ''
                    state.myLocation = loc;
                    state.foundMe = true;
                    state.showLocationError = false;
                    state.locationErrorMessage = '';

                    state.locating = false;
                  
                }

                function geo_error(error) {
                  var message = "We could not get your location. You can search for a place instead.";

                  if (error && error.code === error.PERMISSION_DENIED) {
                    message = "Location permission was denied. You can enable location access in your browser settings, or search for a place instead.";
                  } else if (error && error.code === error.POSITION_UNAVAILABLE) {
                    message = "Your location is unavailable right now. Try again, or search for a place instead.";
                  } else if (error && error.code === error.TIMEOUT) {
                    message = "Finding your location took too long. Try again, or search for a place instead.";
                  }

                  show_location_error(message);

                }

                var geo_options = {
                  enableHighAccuracy: true, 
                  maximumAge        : 30000, 
                  timeout           : 27000
                };

                // var wpid = navigator.geolocation.watchPosition(geo_success, geo_error, geo_options);
                var wpid = navigator.geolocation.getCurrentPosition(geo_success, geo_error, geo_options);            
  },
  TOGGLE_SIDEBAR(state){
    state.sidebarShow = !state.sidebarShow;
  },
  IS_SEARCHING(state){
    state.sidebarShow = false
    state.isSearching = !state.isSearching;
  },
  IN_DIRECTION_MODE(state){
    state.directionsMode = !state.directionsMode;
  },
  // RECEIVED_PUBLIC_CALLS(state, data){

  //   state.publicCalls = data;

  // },
  RECEIVED_WIKI_GEOJSON(state, data){

    state.publicCalls = data
    if (!data) state.activeCall = {}
    state.featured = !!(data && data.featured)


  }
  
}

export default new Vuex.Store({
  state,
  mutations
})
