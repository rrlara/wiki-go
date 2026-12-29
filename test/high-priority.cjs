// After building dist/: node test/high-priority.cjs
// Real Mapbox GL and map styles, controlled article and place data.
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const express = require('express')
const path = require('node:path')
let root, map, article
const seattle = [-122.335, 47.605]
const london = [-0.128, 51.507]
const geo = '**/w/api.php*generator=geosearch*'
const dbpedia = 'https://dbpedia.org/sparql**'
const find = '#findWikis button'
const search = '.searchButton.rightIcons'
const results = '.typeahead .name'
const preview = '.desktopViewButton'
const headers = {'access-control-allow-origin': '*'}

function rows(city, [lng, lat], count) {
  const literal = value => ({type: 'literal', value: String(value)})
  return {results: {bindings: Array.from({length: count}, (_, i) => ({
    label: literal(city + ' ' + i), wikiPageID: literal(17187778 + i),
    lat: literal(lat + i / 10000), lng: literal(lng), abstract: literal('Description'),
    image: literal(root + 'static/preview.png'), thumbnail: literal(root + 'static/preview.png'),
    link: literal('https://en.wikipedia.org/wiki/' + city + '_' + i)
  }))}}
}

async function setup(browser, width = 390, height = 844) {
  const p = await browser.newPage({
    viewport: {width, height}, isMobile: width < 900, hasTouch: width < 900
  })
  p.setDefaultTimeout(12000)
  const errors = []
  p.on('pageerror', error => errors.push(error.message))
  p.on('console', msg => {
    if (/Too many active WebGL/.test(msg.text())) errors.push(msg.text())
  })
  p.verify = async () => {
    assert.deepEqual(errors, [])
    await p.close()
  }
  await p.route('**/geocoding/v5/**', route => {
    const term = new URL(route.request().url()).pathname.split('/').pop().split('.')[0]
    const cities = term === 'Paris' ? ['France', 'Texas', 'Tennessee', 'Ontario', 'Kentucky'] : ['City']
    const coordinates = term === 'London' ? london : seattle
    return route.fulfill({headers, json: {features: cities.map(name => ({
      place_name: term + ', ' + name, geometry: {type: 'Point', coordinates}
    }))}})
  })
  await p.route('https://en.wikipedia.org/w/api.php**', route => {
    const params = new URL(route.request().url()).searchParams
    const pages = {}
    if (params.get('pageids') === '17187778') {
      pages[17187778] = {pageid: 17187778, title: '1000 Second Avenue', extract: 'Seattle tower',
        coordinates: [{lon: seattle[0], lat: seattle[1]}]}
    }
    return route.fulfill({headers, json: {query: {pages}, parse: {images: []}}})
  })
  return p
}

async function healthy(p) {
  await p.waitForSelector('#findWikis button:visible, .card:visible')
  await p.waitForFunction(() => {
    const canvas = document.querySelector('#map canvas')
    return canvas && canvas.clientWidth === innerWidth && canvas.clientHeight === innerHeight &&
      !canvas.getContext('webgl').isContextLost()
  })
}

async function choose(p, name) {
  await p.click(search)
  await p.fill('.typeahead input', name)
  await p.locator(results).first().click()
}

async function inCity(p, lng) {
  await p.waitForFunction(value => {
    const parts = (localStorage.launchLocation || '').split(',').map(Number)
    return Math.abs(parts[1] - value) < 0.01 && parts[2] >= 12
  }, lng, {timeout: 20000})
}

async function links(p, selector, expected) {
  const urls = await p.locator(selector).evaluateAll(links => links.map(a => a.href))
  assert.equal(urls.length, 2)
  assert.equal(new URL(urls[0]).searchParams.get('url'), expected)
  assert.equal(new URL(urls[1]).searchParams.get('u'), expected)
}

async function sharing(browser) {
  const p = await setup(browser)
  await p.goto(article)
  await p.waitForSelector('.modal-full h3')
  assert.equal(await p.textContent('.modal-full h3'), '1000 Second Avenue')
  assert.equal(await p.inputValue('#foo'), article)
  await links(p, '.articleActions a', article)
  await p.click('.modalClose')
  await healthy(p)
  await inCity(p, seattle[0])
  await p.click('.shareButton')
  await links(p, '.share a', map)
  await p.keyboard.press('Escape')
  await p.goto(map + '?article=999999999')
  await p.waitForSelector('.articleStatus a')
  await p.click('.modalClose')
  await healthy(p)
  await p.verify()
  console.log('PASS LINK-01 LINK-02 LINK-03')
}

async function stress(browser) {
  const p = await setup(browser, 1060, 800)
  await p.route('https://dbpedia.org/sparql**', route => route.fulfill({headers, json: rows('Seattle', seattle, 21)}))
  await p.goto(map)
  await p.waitForSelector(find)
  for (const name of ['About', 'Search places']) {
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), name)
  }
  await p.keyboard.press('Enter')
  await p.waitForSelector('.typeahead input:focus')
  await p.keyboard.type('Seattle')
  await p.waitForSelector(results)
  await p.keyboard.press('Enter')
  await p.waitForSelector(search + ':focus')
  for (const name of ['Favorites', 'Share', 'Use my location']) {
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), name)
  }
  await p.keyboard.press('Tab')
  await p.keyboard.press('Enter')
  await p.waitForSelector(preview, {timeout: 20000})
  await p.focus('.selectCard')
  await p.keyboard.press('Space')
  await p.waitForSelector('.card.activeMobile')
  await p.keyboard.press('Tab')
  await p.keyboard.press('Enter')
  await p.waitForSelector('#miniMap.showMap')
  for (let i = 0; i < 21; i++) {
    if (i) await p.locator(preview).nth(i).click()
    await p.waitForSelector('#miniMap canvas')
    await p.click('.favoriteToggle')
    await p.keyboard.press('Escape')
    await p.waitForSelector('#miniMap', {state: 'detached'})
    await healthy(p)
  }
  const saved = () => p.evaluate(() => JSON.parse(localStorage.favorites).map(f => f.properties.idx))
  assert.deepEqual(await saved(), Array.from({length: 21}, (_, i) => 'Seattle ' + i))
  await p.reload()
  await healthy(p)
  await p.click('.favoritesButton')
  await p.waitForSelector('.favorites .name')
  assert.equal(await p.locator('.favorites .name').count(), 21)
  assert.equal((await p.locator('.favorites .name').first().innerText()).trim(), 'Seattle 0')
  await p.locator('.favorites .name').first().click()
  await p.waitForSelector('#favMap canvas')
  await p.verify()
  console.log('PASS NAV-06 MAP-01 SAVE-01')
}

function page(pageid, title, [lon, lat]) {
  return {pageid, title, description: 'Short description', coordinates: [{lon, lat}]}
}

async function race(browser) {
  const p = await setup(browser)
  let release
  const stalled = new Promise(resolve => { release = resolve })
  let fallback = false
  await p.route(dbpedia, async route => {
    fallback = true
    await stalled
    await route.fulfill({headers, json: rows('Seattle', seattle, 5)})
  })
  const boxes = []
  await p.route(geo, async route => {
    const box = new URL(route.request().url()).searchParams.get('ggsbbox').split('|').map(Number)
    boxes.push(box)
    if (boxes.length === 1) {
      await stalled
    }
    await route.fulfill({headers, json: {query: {pages: {10: page(10, 'London', london)}}}})
  })
  await p.goto(map)
  await choose(p, 'Seattle')
  await inCity(p, seattle[0])
  const started = p.waitForRequest(geo)
  const aborted = p.waitForEvent('requestfailed', {predicate: r => r.url().includes('generator=geosearch')})
  await p.click(find)
  await started
  await choose(p, 'London')
  await aborted
  await p.tap(find)
  await p.waitForSelector(preview, {timeout: 20000})
  assert.equal(await p.innerText('.explorer h1'), 'London')
  assert.equal(boxes.length, 2)
  assert.ok(boxes[1][1] < london[0] && boxes[1][3] > london[0])
  assert.equal(await p.locator('.card').count(), 1)
  assert.equal(await p.textContent('.card .title'), 'London')
  assert.equal(fallback, false)

  // A move after Wikipedia failed should cancel a pending DBpedia lookup too.
  await choose(p, 'Seattle')
  await inCity(p, seattle[0])
  await p.route(geo, route => route.fulfill({headers, status: 503, body: ''}))
  const backup = p.waitForRequest(dbpedia)
  const cancelled = p.waitForEvent('requestfailed', {predicate: r => r.url().includes('dbpedia.org')})
  await p.click(find)
  await backup
  await choose(p, 'London')
  await cancelled
  release()
  await inCity(p, london[0])
  assert.equal(await p.locator('.card').count(), 0)
  assert.ok(await p.isEnabled(find))
  await p.verify()
  console.log('PASS MAP-02 MAP-03: superseded Wikipedia and backup requests cancelled')
}

async function nearby(browser) {
  const p = await setup(browser)
  let searches = 0
  let backups = 0
  let extracts = 0
  let resume
  const hold = new Promise(resolve => { resume = resolve })
  await p.route(dbpedia, route => {
    backups++
    return route.fulfill({headers, json: rows('Backup', seattle, 1)})
  })
  const place = page(17187778, 'Seattle tower', seattle)
  await p.route('**/w/api.php*pageids=17187778*', route => {
    extracts++
    return route.fulfill({headers, json: {query: {pages: {
      17187778: {...place, extract: 'Full introduction'}
    }}}})
  })
  await p.route(geo, async route => {
    const params = new URL(route.request().url()).searchParams
    if (params.has('picontinue')) {
      await hold
      return route.fulfill({headers, json: {query: {pages: {
        17187778: {...place, thumbnail: {source: './static/icon-lsl.png'}}
      }}}})
    }
    searches++
    await route.fulfill({headers, json: {
      continue: {picontinue: 17187778, continue: '||coordinates|description'},
      query: {pages: {17187778: place, 20: page(20, 'Outside', london), 21: {title: 'No location'}}}
    }})
  })
  await p.goto(map)
  await choose(p, 'Seattle')
  await p.tap(find)
  await p.waitForSelector('.card')
  assert.equal(await p.locator('.card').count(), 1)
  assert.equal(await p.textContent('.subtitle'), 'Short description')
  assert.equal(extracts, 0)
  assert.equal(await p.locator('.card img').count(), 0)
  assert.ok(await p.isEnabled(find))
  resume()
  await p.waitForSelector('.card img')
  await p.tap(find)
  await p.waitForSelector('.card img')
  await p.tap(preview)
  await p.waitForFunction(() => document.querySelector('.abstract')?.textContent === 'Full introduction')
  assert.equal(extracts, 1)
  assert.equal(searches, 1)
  assert.equal(backups, 0)
  await p.verify()
  console.log('PASS Wikipedia first, lazy photos and text, cache, no DBpedia on success')
}

async function tiled(browser) {
  const p = await setup(browser, 1200, 800)
  await p.addInitScript(() => { localStorage.launchLocation = '47.605,-122.335,11' })
  const boxes = []
  let resume
  const hold = new Promise(resolve => { resume = resolve })
  let active = 0
  let peak = 0
  await p.route(geo, async route => {
    const box = new URL(route.request().url()).searchParams.get('ggsbbox').split('|').map(Number)
    boxes.push(box)
    const n = boxes.length
    peak = Math.max(peak, ++active)
    if (n > 1) await hold
    active--
    if (n === 2) return route.fulfill({headers, json: {error: {code: 'toobig'}}})
    const [north, west, south, east] = box
    const center = [(east + west) / 2, (north + south) / 2]
    await route.fulfill({headers, json: {query: {pages: {
      [n]: page(n, 'Tile ' + n, center), 17187778: page(17187778, 'Shared', seattle)
    }}}})
  })
  let backups = 0
  await p.route(dbpedia, route => {
    backups++
    return route.fulfill({headers, json: rows('Backup', seattle, 2)})
  })
  await p.goto(map)
  await p.click(find)
  await p.waitForSelector('.card')
  assert.ok(await p.isDisabled(find))
  await p.click('[aria-label="View article: Tile 1"]')
  resume()
  await p.waitForSelector(find + ':enabled')
  assert.equal(await p.textContent('.reader h3'), 'Tile 1')
  await p.click('.modalClose')
  assert.equal(backups, 1)
  assert.ok(boxes.length >= 2 && boxes.length <= 12)
  assert.ok(peak <= 2)
  assert.ok(Math.min(...boxes.map(box => box[1])) < -122.53)
  assert.ok(Math.max(...boxes.map(box => box[3])) > -122.14)
  assert.ok(Math.max(...boxes.map(box => box[0])) > 47.69)
  assert.ok(Math.min(...boxes.map(box => box[2])) < 47.52)
  const titles = await p.locator('.card .title').allTextContents()
  assert.equal(titles.length, boxes.length + 1)
  assert.equal(titles.filter(t => t === 'Shared').length, 1)
  assert.ok(titles.includes('Backup 1') && !titles.includes('Backup 0'))
  await p.verify()
  console.log('PASS wide map, progressive cards, duplicate IDs, partial fallback')
}

async function backupReader(browser) {
  const p = await setup(browser)
  const fallback = rows('Seattle', seattle, 2)
  for (const row of fallback.results.bindings) {
    row.label.value = 'Smith Tower'
    row.link.value = 'https://en.wikipedia.org/wiki/Smith_Tower'
    row.wikiPageID.value = ''
    row.image.value = row.thumbnail.value = './static/icon-lsl.png'
  }
  await p.route(geo, route => route.fulfill({headers, json: {error: {code: 'unavailable'}}}))
  await p.route(dbpedia, route => route.fulfill({headers, json: fallback}))
  await p.route('**/w/api.php*titles=Smith_Tower*', route => route.fulfill({
    headers, json: {query: {pages: {42: {...page(42, 'Smith Tower', seattle), extract: 'Tower history'}}}}
  }))
  await p.goto(map)
  await choose(p, 'Seattle')
  await p.tap(find)
  await p.waitForSelector('.groupBadge')
  assert.equal(await p.locator('.card').count(), 1)
  await p.tap(preview)
  await p.waitForFunction(() => document.querySelector('.abstract')?.textContent === 'Tower history')
  await links(p, '.articleActions a', map + '?article=42')
  await p.verify()
  console.log('PASS grouped backup articles and title-only reader links')
}

async function recovery(browser) {
  const p = await setup(browser)
  let attempts = 0
  let backups = 0
  await p.route(geo, route => {
    attempts++
    if (attempts === 1) return route.fulfill({headers, status: 503, body: ''})
    if (attempts === 2) return route.fulfill({headers, json: {batchcomplete: ''}})
    return route.fulfill({headers, json: {query: {pages: {42: page(42, 'Recovered', seattle)}}}})
  })
  await p.route(dbpedia, route => {
    backups++
    return route.fulfill({headers, status: 503, body: ''})
  })
  await p.goto(map)
  await choose(p, 'Seattle')
  await p.tap(find)
  await p.waitForSelector('.notice')
  assert.ok(await p.isEnabled(find))
  await p.tap(find)
  await p.waitForSelector('.empty')
  assert.equal(await p.locator('.notice').count(), 0)
  await p.tap('[aria-label="Zoom in"]')
  await p.tap(find)
  await p.waitForSelector('.card')
  assert.equal(await p.innerText('.title'), 'Recovered')
  assert.equal(attempts, 3)
  assert.equal(backups, 2)
  await p.verify()

  const wide = await setup(browser)
  await wide.addInitScript(() => { localStorage.launchLocation = '47.605,-122.335,6' })
  let requests = 0
  wide.on('request', request => {
    if (/generator=geosearch|dbpedia.org/.test(request.url())) requests++
  })
  await wide.goto(map)
  await wide.tap(find)
  await wide.waitForSelector('.notice')
  assert.match(await wide.innerText('.notice'), /Zoom in/)
  assert.equal(requests, 0)
  await wide.verify()
  console.log('PASS double outage, empty map, retry, request cap')
}

async function explore(browser) {
  const p = await setup(browser)
  await p.goto(map)
  await healthy(p)
  await p.waitForSelector('.photoPin:visible')
  assert.equal(await p.locator('.card').count(), 10)
  await p.waitForFunction(() => [...document.querySelectorAll('.photoPin img')].every(img => img.naturalWidth))
  const session = await p.context().newCDPSession(p)
  const swipe = (type, x) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: x ? [{x, y: 768}] : []
  })
  await swipe('touchStart', 260)
  for (let x = 240; x > 25; x -= 20) await swipe('touchMove', x)
  await swipe('touchEnd')
  await p.waitForFunction(() => document.querySelector('.cards').scrollLeft > 180)
  assert.equal(await p.locator('.reader').count(), 0)
  await p.tap('[aria-label="Select Golden Gate Bridge"]')
  await p.waitForFunction(() => document.querySelector('.cards').scrollLeft < 5)
  await p.tap('.activeMobile .quickSave')
  await p.tap('.mobileExpand')
  await p.tap('[aria-label="Grid view"]')
  await p.tap('.grid .activeMobile .desktopViewButton')
  await p.waitForSelector('.favoriteToggle[aria-pressed=true]')
  await p.tap('.gallery')
  await p.waitForSelector('.modal img')
  await p.keyboard.press('Escape')
  await p.tap('.modalClose')
  await p.tap('.mobileExpand')
  await p.tap('.layerToggle')
  await p.waitForSelector('.layerToggle[aria-pressed=true]')
  await p.setViewportSize({width: 844, height: 390})
  await healthy(p)
  await p.click('[aria-label="Grid view"]')
  assert.ok(await p.locator('.card').evaluateAll(cards => cards.every(card =>
    card.scrollHeight <= card.clientHeight && card.scrollWidth <= card.clientWidth
  )))
  await p.click('.fold')
  await p.waitForSelector('.explorer', {state: 'detached'})
  await p.click('.fold')
  await p.waitForSelector('.quickSave[aria-pressed=true]')
  await p.verify()
  console.log('PASS photo pins, swipe, list/grid, saved state, gallery, layer switch, rotation')
}

async function zoom(browser) {
  const p = await setup(browser)
  const bounds = []
  await p.route('**/w/api.php*pageids=12103*', route => route.fulfill({
    headers, json: {query: {pages: {
      12103: {pageid: 12103, title: 'Golden Gate Bridge', extract: 'A long article. '.repeat(200)}
    }}}
  }))
  await p.route('https://dbpedia.org/sparql**', route => {
    const query = new URL(route.request().url()).searchParams.get('query')
    const [west, east, south, north] = [...query.matchAll(/\?(?:lng|lat) [<>] ([-.\d]+)/g)]
      .map(match => Number(match[1]))
    bounds.push({width: east - west, height: north - south})
    return route.fulfill({headers, json: rows('Seattle', seattle, 0)})
  })
  await p.goto(map)
  await healthy(p)
  const session = await p.context().newCDPSession(p)
  async function pinch(y) {
    const send = (type, distance) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: distance ? [{x: 195 - distance, y, id: 1}, {x: 195 + distance, y, id: 2}] : []
    })
    await send('touchStart', 40)
    for (let d = 50; d <= 130; d += 10) await send('touchMove', d)
    await send('touchEnd')
    assert.equal(await p.evaluate(() => visualViewport.scale), 1)
  }
  await p.tap('.desktopViewButton')
  await p.waitForFunction(() => document.querySelector('.abstract')?.innerText.length > 2000)
  await pinch(230)
  const scroll = (type, y) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: y ? [{x: 180, y}] : []
  })
  await scroll('touchStart', 680)
  for (let y = 660; y >= 460; y -= 20) await scroll('touchMove', y)
  await scroll('touchEnd')
  await p.waitForFunction(() => document.querySelector('.reader').scrollTop > 0)
  assert.equal(await p.evaluate(() => document.querySelector('.reader').dispatchEvent(
    new Event('gesturestart', {bubbles: true, cancelable: true})
  )), false)
  await p.tap('.modalClose')
  await p.tap(find)
  await p.waitForSelector('.empty')
  await p.tap('.searchAgain')
  const zoomBefore = await p.evaluate(() => Number(localStorage.launchLocation.split(',')[2]))
  await pinch(520)
  await p.waitForFunction(z => Number(localStorage.launchLocation.split(',')[2]) > z, zoomBefore)
  await p.tap(find)
  await p.waitForSelector('.empty')
  assert.equal(bounds.length, 2)
  assert.ok(bounds[1].width > 0 && bounds[1].width < bounds[0].width)
  assert.ok(bounds[1].height > 0 && bounds[1].height < bounds[0].height)
  await p.verify()
  console.log('PASS page stays at 1x, reader scrolls, map pinch narrows article search bounds')
}

async function touch(browser) {
  const p = await setup(browser, 568, 320)
  await p.goto(map)
  await p.tap(search)
  await p.fill('.typeahead input', 'Paris')
  await p.waitForSelector(results)
  const session = await p.context().newCDPSession(p)
  const send = (type, y) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: y ? [{x: 180, y}] : []
  })
  await send('touchStart', 220)
  for (let i = 1; i <= 7; i++) await send('touchMove', 220 - 15 * i)
  await send('touchEnd')
  await p.waitForFunction(() => document.querySelector('.typeahead ul').scrollTop > 0)
  assert.equal(await p.evaluate(() => localStorage.getItem('savedPlaces')), null)
  await p.locator(results).last().tap()
  await p.waitForSelector(find)
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.savedPlaces)[0].name), 'Paris, Kentucky')
  await p.verify()
  console.log('PASS FIND-01')
}

async function startup(browser) {
  for (const block of ['**/mapbox-gl.js', '**/styles/v1/mapbox/light-v9*', 'WebGL']) {
    const p = await setup(browser)
    if (block === 'WebGL') {
      await p.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (name, ...rest) {
          return name.includes('webgl') ? null : get.call(this, name, ...rest)
        }
      })
    } else {
      await p.route(block, route => route.abort())
    }
    await p.goto(map)
    await p.waitForSelector('.mapFailure button', {timeout: 19000})
    assert.equal(await p.isVisible('.spinner'), false)
    if (block !== 'WebGL') {
      await p.unroute(block)
      await p.click('.mapFailure button')
      await healthy(p)
    }
    await p.verify()
  }
  const p = await setup(browser)
  await p.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Denied', 'SecurityError') }
  }))
  await p.goto(article)
  await p.click('.favoriteToggle')
  await p.waitForSelector('.modal-full [role=alert]')
  await p.click('.modalClose')
  await healthy(p)
  await p.click('.favoritesButton')
  await p.waitForSelector('.favorites .name')
  await p.verify()
  const corrupt = await setup(browser)
  await corrupt.addInitScript(() => {
    localStorage.favorites = '{broken'
    localStorage.savedPlaces = 'not-json'
    localStorage.launchLocation = 'x,y,z'
  })
  await corrupt.goto(map)
  await healthy(corrupt)
  await corrupt.verify()
  console.log('PASS MAP-04 MAP-05')
}

async function run() {
  const app = express()
  app.use('/wiki-go', express.static(path.resolve(__dirname, '../dist')))
  const server = app.listen(0, '127.0.0.1')
  let browser
  try {
    await require('node:events').once(server, 'listening')
    root = 'http://127.0.0.1:' + server.address().port + '/wiki-go/'
    map = root + '#!/map'
    article = map + '?article=17187778'
    browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']})
    for (const check of [backupReader, recovery, nearby, tiled, race, zoom, sharing, stress, touch, startup, explore]) {
      await check(browser)
    }
  } finally {
    server.close()
    if (browser) await browser.close()
  }
}
run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
