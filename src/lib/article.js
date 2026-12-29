import Vue from 'vue'

export function validId(id) {
  return (typeof id === 'string' || typeof id === 'number') && /^[1-9][0-9]*$/.test(id)
}

export function mapUrl(id) {
  const base = window.location.origin + window.location.pathname
  return base + '#!/map' + (validId(id) ? '?article=' + id : '')
}

export function shareLinks(url, title) {
  const encoded = encodeURIComponent(url)
  return {
    twitter: 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(title) + '&url=' + encoded,
    facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + encoded
  }
}

// The ID on a card comes from Wikipedia. DBpedia does not always have that ID
// or an English abstract, even for a place that appears in an area search.
export function loadArticle(id, title) {
  const lookup = validId(id) ? {pageids: id} : {titles: title}
  return Vue.http({
    url: 'https://en.wikipedia.org/w/api.php',
    method: 'GET',
    timeout: 15000,
    data: {
      action: 'query', prop: 'extracts|coordinates|pageimages', exintro: 1,
      explaintext: 1, piprop: 'original|thumbnail', pithumbsize: 600,
      redirects: 1, format: 'json', origin: '*', ...lookup
    }
  }).then(response => {
    const pages = response.data.query && response.data.query.pages
    const page = pages && pages[Object.keys(pages)[0]]
    if (!page || !page.title || !validId(page.pageid)) throw new Error('Article not found')
    return toFeature(page)
  })
}

export function toFeature(page) {
  const point = page.coordinates && page.coordinates[0]
  const image = page.thumbnail || page.original
  return {
    type: 'Feature',
    geometry: point && Math.abs(point.lon) <= 180 && Math.abs(point.lat) <= 90
      ? {type: 'Point', coordinates: [point.lon, point.lat]} : null,
    properties: {
      idx: page.title,
      label: {value: page.title},
      abstract: {value: page.extract || ''},
      kind: page.description || '',
      wikiPageID: {value: String(page.pageid)},
      link: {value: 'https://en.wikipedia.org/?curid=' + page.pageid},
      image: {value: image ? image.source : ''},
      thumbnail: {value: image ? image.source : ''}
    }
  }
}

export function copyLink(field) {
  function fallback() {
    field.focus()
    field.select()
    try { return document.execCommand('copy') } catch (error) { return false }
  }
  if (!navigator.clipboard) return Promise.resolve(fallback())
  return navigator.clipboard.writeText(field.value).then(() => true, fallback)
}
