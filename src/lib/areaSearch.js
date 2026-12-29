import Vue from 'vue'
import {toFeature, validId} from './article'

const api = 'https://en.wikipedia.org/w/api.php'
const cache = new Map()
const maxTiles = 12
const maxPlaces = 250

// GeoData limits the area of a box, not the length of its longest edge.
// Use the latitude nearest the equator to allow for wider tiles at that end.
function tilesFor([north, west, south, east]) {
  const lat = Math.max(0, south, -north)
  const width = (east - west) * 111.32 * Math.cos(lat * Math.PI / 180)
  const height = (north - south) * 111.32
  const count = Math.max(1, Math.ceil(width * height / 380))
  if (count > maxTiles) return []

  // Pick the closest-to-square layout within the request budget.
  let columns = 1
  let rows = count
  let best = Infinity
  for (let x = 1; x <= count; x++) {
    const y = Math.ceil(count / x)
    const aspect = (width / x) / (height / y)
    const score = Math.abs(Math.log(aspect)) + (x * y - count) / count
    if (x * y <= maxTiles && score < best) {
      columns = x
      rows = y
      best = score
    }
  }
  const tiles = []
  for (let y = 0; y < rows; y++) {
    const top = north - (north - south) * y / rows
    const bottom = north - (north - south) * (y + 1) / rows
    for (let x = 0; x < columns; x++) {
      const left = west + (east - west) * x / columns
      const right = west + (east - west) * (x + 1) / columns
      tiles.push([top, left, bottom, right])
    }
  }
  return tiles
}

function inBounds(feature, [north, west, south, east]) {
  if (!feature.geometry) return false
  const [lng, lat] = feature.geometry.coordinates
  return lat >= south && lat <= north && lng >= west && lng <= east
}

function remember(key, result) {
  if (cache.size >= 24) cache.delete(cache.keys().next().value)
  cache.set(key, {result, expires: Date.now() + 5 * 60 * 1000})
}

// The same search owns the geographic queries, backup and optional image
// requests. Moving the map aborts outstanding XHRs as well as queued work.
export function areaSearch(bounds) {
  const box = [bounds.getNorth(), bounds.getWest(), bounds.getSouth(), bounds.getEast()]
  const tiles = tilesFor(box)
  const limit = tiles.length ? Math.floor(maxPlaces / tiles.length) : 0
  const pending = new Set()
  const images = []
  let cancelled = false
  let unavailable = false

  function cancel() {
    cancelled = true
    pending.forEach(request => request.cancel())
  }

  async function get(url, data, timeout) {
    let xhr
    try {
      const response = await Vue.http({
        url, method: 'GET', data, timeout,
        beforeSend(request) {
          xhr = request
          pending.add(request)
        }
      })
      return response.data
    } finally {
      pending.delete(xhr)
    }
  }

  async function lookup(tile) {
    const key = tile.map(value => value.toFixed(7)).join('|') + ':' + limit
    const hit = cache.get(key)
    if (hit && hit.expires > Date.now()) return hit.result
    if (hit) cache.delete(key)

    const params = {
      // Distance ranking can fill the entire result budget in a few downtown blocks.
      action: 'query', generator: 'geosearch', ggssort: 'relevance', ggsbbox: tile.join('|'), ggslimit: limit,
      prop: 'coordinates|pageimages|description', colimit: limit, pilimit: 50,
      piprop: 'thumbnail', pithumbsize: 640, format: 'json', origin: '*'
    }
    const data = await get(api, params, 4000)
    if (!data || data.error || (!data.query && data.batchcomplete == null)) {
      throw new Error('Wikipedia search failed')
    }
    const pages = (data.query && data.query.pages) || {}
    const features = Object.keys(pages).map(id => pages[id])
      .filter(page => page && validId(page.pageid) && page.title)
      .sort((a, b) => a.index - b.index)
      .map(toFeature).filter(feature => inBounds(feature, tile))
      .sort((a, b) => Number(!!b.properties.image.value) - Number(!!a.properties.image.value))
    const result = {features, params, next: data.continue}
    if (!cancelled && features.length) remember(key, result)
    return result
  }

  async function search(publish, backup) {
    const seen = new Set()
    const titles = new Set()
    let failures = 0
    let index = 0
    function append(features) {
      const fresh = []
      features.forEach(feature => {
        const p = feature.properties
        const id = p.wikiPageID && p.wikiPageID.value
        const key = validId(id) ? 'id:' + id : 'title:' + p.idx
        if (seen.size >= maxPlaces || seen.has(key) || titles.has(p.idx)) return
        seen.add(key)
        titles.add(p.idx)
        fresh.push(feature)
      })
      if (fresh.length) publish(fresh)
    }
    async function worker() {
      while (!cancelled && !unavailable && index < tiles.length) {
        let result
        try {
          result = await lookup(tiles[index++])
        } catch (error) {
          // Avoid waiting through every tile timeout during an outage.
          failures++
          if (error.status === 429 || failures >= 2) unavailable = true
          continue
        }
        if (cancelled) return
        append(result.features)
        if (result.next) images.push(result)
      }
    }

    await Promise.all([worker(), worker()])
    if (!cancelled && (failures || !seen.size)) {
      try {
        const fallback = await backup(get)
        if (!cancelled) append(fallback)
      } catch (error) {
        // A successful but empty Wikipedia response is not a service outage.
        if (failures) throw error
      }
    }
  }

  // PageImages covers 50 pages at a time. Follow its continuation after
  // the places are interactive, without reordering cards or resetting pins.
  async function loadImages() {
    for (const result of images) {
      const byId = new Map(result.features.map(f => [f.properties.wikiPageID.value, f]))
      let remaining = Math.ceil(limit / 50) - 1
      while (!cancelled && !unavailable && result.next && result.next.picontinue && remaining-- > 0) {
        const data = await get(api, {...result.params, ...result.next}, 4000)
        if (cancelled || !data.query) return
        const pages = data.query.pages || {}
        Object.keys(pages).forEach(id => {
          const item = byId.get(id)
          const thumb = pages[id].thumbnail
          if (item && thumb) {
            item.properties.image.value = thumb.source
            item.properties.thumbnail.value = thumb.source
          }
        })
        if (data.continue && data.continue.picontinue === result.next.picontinue) return
        result.next = data.continue
      }
    }
  }

  return {tooWide: !tiles.length, cancel, search, loadImages}
}
