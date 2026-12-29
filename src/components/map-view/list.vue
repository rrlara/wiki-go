<template>

<div>
    

    <button class="locateMe" aria-label="Use my location" @click="getMyLocation()" :disabled="locating">
      <i class="fa fa-location-arrow" :class="{'activeLocation': foundMe }" v-if="!locating"></i>
      <i class="fa fa-spinner fa-spin" v-else></i>
    </button>

    <div v-if="publicCalls != null" id="mobile-list-view" class="mobile-list-view" :class="{ active: publicCalls != null}"
    v-show="hideStuff"
    >


    <div class="card" v-for="item in publicCalls.features"
      id="mobile-{{item.properties.label.value}}"
      :class="{activeMobile: activeCall.properties && activeCall.properties.idx === item.properties.idx}">
      <button class="selectCard" :aria-label="'Show on map: ' + item.properties.idx" @click="updateActiveCall(item)"></button>
      <button class="desktopViewButton" :aria-label="'View article: ' + item.properties.idx" @click="openArticle(item)">
        view
      </button>

    <div class="groupBadge" v-if="item.properties.groupCount > 1">
      <i class="fa fa-clone" aria-hidden="true"></i>
      <span>{{item.properties.groupCount}}</span>
    </div>

      <div class="card-image">
        <div class="card-photo" v-if="item.properties.thumbnail.value" style="background: url({{item.properties.thumbnail.value | replaceHttp}});"></div>
      </div>
      <div class="card-content">
        <div class="media">

          <div class="media-content">
            <p class="title is-5">{{item.properties.label.value}}</p>
          </div>
        </div>

        <div class="content">
          <small>{{ $index + 1 }} of {{publicCalls.features.length}}</small><br>
          <small v-if="item.properties.groupCount > 1">{{item.properties.groupCount}} grouped records</small><br v-if="item.properties.groupCount > 1">
          <strong v-if="foundMe">{{updateDistances(item)}} &nbsp;<i class="fa fa-arrow-circle-right" 
            style="transform: rotate({{updateBearing(item)}}deg)"
            aria-hidden="true"
            class="dirIndicator"></i>
          </strong>
        </div>
      </div>
    </div>
        
    </div>
</div>

</template>
<script>

import Distance from '../../lib/Distance'
import {validId} from '../../lib/article'
import { updateActiveCall, showModal, getMyLocation } from '../../vuex/actions'

export default {
  name: 'List',
  vuex: {
    getters: {
      myLocation: state => state.myLocation,
      publicCalls: state => state.publicCalls,
      foundMe: state => state.foundMe,
      locating: state => state.locating,
      showSidebar: state => state.sidebarShow,
      activeCall: state => state.activeCall,
      showFavorites: state => state.showFavorites,
      showShare: state => state.showShare,
      isSearching: state => state.isSearching
    },
    actions: {updateActiveCall, showModal, getMyLocation}
  },
  computed: {
    hideStuff() {
      return !this.showSidebar && !this.showFavorites && !this.isSearching && !this.showShare
    }
  },
  methods: {
    openArticle(item) {
      this.updateActiveCall(item)
      const id = item.properties.wikiPageID
      if (id && validId(id.value)) {
        this.$route.router.go({path: '/map', query: {article: id.value}})
      } else {
        this.showModal(true)
      }
    },
    updateDistances: function(call){
          var self = this;
          var callLocation = {
              latitude: call.geometry.coordinates[1],
              longitude: call.geometry.coordinates[0]
          }

          var dist = Distance.getDistances(callLocation, this.myLocation)

          if (dist < 0.189394){
            dist = (dist * 3280.84).toFixed(0) + " feet away"
          }else{
            dist = dist + " miles away"
          }

          return dist


        
      },
      goToDirectionsPage: function(){

        var self = this;
        setTimeout(function () {
          var selfself = self;
          selfself.$router.go({ name: 'directions', force: true});
        }, 500)
        
      },
      updateBearing: function(call){
          var self = this;
          var callLocation = {
              latitude: call.geometry.coordinates[1],
              longitude: call.geometry.coordinates[0]
          }

          function radians(deg) {
             return deg * Math.PI / 180;
          }
          function degrees(rad) {
            return rad * 180 / Math.PI;
          }
                  
          var startLat = radians(this.myLocation.latitude);
          var startLong = radians(this.myLocation.longitude);
          var endLat = radians(callLocation.latitude);
          var endLong = radians(callLocation.longitude);

          var dLong = endLong - startLong;

          var dPhi = Math.log(Math.tan(endLat/2.0+Math.PI/4.0)/Math.tan(startLat/2.0+Math.PI/4.0));
          if (Math.abs(dLong) > Math.PI){
            if (dLong > 0.0)
               dLong = -(2.0 * Math.PI - dLong);
            else
               dLong = (2.0 * Math.PI + dLong);
          }

          // console.log("sadfsdf: ", (degrees(Math.atan2(dLong, dPhi)) + 360.0) % 360.0);

          // return (degrees(Math.atan2(dLong, dPhi)) + 360.0) % 360.0;

          return Math.round(((degrees(Math.atan2(dLong, dPhi)) + 360.0) % 360.0)-88).toString();

        
      },
  }
}
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style lang="css">

.fade-transition {
  transition: opacity 0.4s ease;
}
.fade-enter, .fade-leave {
  opacity: 0;
}

.distIndicator{
  left: 0px;
}

.count{
  /*color: gray;*/
  font-size: 12px;
}

.dirIndicator{
  position: absolute;
  right: 0px;
  margin-right: 35px;
  color: #4fc08d;
}

.mobile-list-view{
      bottom: -104px;
      position: fixed;
      right: 0;
      left: 0;
      z-index: 100;
      -webkit-transition: bottom .4s cubic-bezier(0.25, .8, .25, 1);
      -moz-transition: bottom .4s cubic-bezier(0.25, .8, .25, 1);
      -o-transition: bottom .4s cubic-bezier(0.25, .8, .25, 1);
      transition: bottom .4s cubic-bezier(0.25, .8, .25, 1);
      overflow-x: auto;
      overflow-y: hidden;
      -webkit-overflow-scrolling: touch;
      touch-action: pan-x;
      -ms-touch-action: pan-x;
      height: 159px;
      display: flex;
      flex-wrap: nowrap;
    }

  @media screen and (min-width: 767px) {

      .mobile-list-view {
          /*width: 768px;*/
          margin: auto;
        }

    }

::-webkit-scrollbar { 
  display: none; 
}
/* optional: show position indicator in red */
::-webkit-scrollbar-thumb {
    background: #FF0000;
}


    .active{
      bottom: 5px;
      -webkit-transition: bottom .4s cubic-bezier(0.25, .8, .25, 1);
      -moz-transition: bottom .4s cubic-bezier(0.25, .8, .25, 1);
      -o-transition: bottom .4s cubic-bezier(0.25, .8, .25, 1);
      transition: bottom .4s cubic-bezier(0.25, .8, .25, 1);
    } 

.image.is-64x64 {
    margin: auto;
}

.card{
  margin: 0px 10px;
  flex: 0 0 calc(100vw - 40px);
  max-width: 440px;
  position: relative;
  border-radius: 10px;
  border: 2px solid rgba(79, 192, 141, 0.0);
  height: 150px;
  opacity: 0.8;
  touch-action: pan-x;
}

.image img {
    display: block;
    height: 64px;
    margin: auto;   
}
.card-image{
  height: 70px;
  background: #45565a;
  border-radius: 8px 8px 0 0;
}
.card-photo {
  height: 100%;
  border-top-right-radius: 10px;
  border-top-left-radius: 10px;
  background-position: 50% 50% !important;
}
.card-content{
  /*background-color: #fff;*/
  padding: 10px;
}

.card .media{
  white-space: nowrap;
    overflow: hidden;
    -webkit-line-clamp: 1;
    -webkit-box-orient: vertical;
    text-overflow: ellipsis;
}

.activeMobile{
  border: 2px solid rgba(79, 192, 141, 1);
  color: #fff !important;
  background-color: #a7dfc6;
  opacity: 1;
  /*overflow: auto;*/
}

.locateMe{
  border: none;
  position: absolute;
  bottom: 170px;
  right: 19px;
  z-index: 100;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  background-color:rgba(192,192,192,0.3); 
  z-index: 200;
  
}
.locateMe i {
    left: 11px;
    position: absolute;
    font-size: 20px;
    top: 10px;
    color: #fff;
}
.locateMe button{
  background-color: #4fc08d !important;
}

.activeLocation{
  color: #009ACD !important;
}

.selectCard {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: transparent;
  border: 0;
  z-index: 1;
}

#app .selectCard:focus-visible {
  outline-offset: -4px;
}

.desktopViewButton{
    background: transparent;
    padding: 0;
    border: 0;
    position: absolute;
    right: 10px;
    top: 10px;
    color: #fff;
    z-index: 1;
    font-size: 20px;
    cursor: pointer;
    text-shadow: 1px 2px 3px #666;
}

.groupBadge{
  pointer-events: none;
  position: absolute;
  left: 10px;
  top: 10px;
  z-index: 2;
  min-width: 38px;
  height: 24px;
  padding: 0 8px;
  border-radius: 12px;
  background-color: rgba(79, 192, 141, 0.95);
  color: #fff;
  font-size: 13px;
  line-height: 24px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.35);
  text-align: center;
}

.groupBadge i{
  margin-right: 4px;
}

</style>
