// Featured locations and photo credits from Wikipedia and Wikimedia Commons.
export const places = [
  {"id":12103,"name":"Golden Gate Bridge","kind":"Suspension bridge","point":[-122.47861111,37.81972222],"file":"Golden_Gate_Bridge_as_seen_from_Battery_East.jpg","artist":"Frank Schulenburg","license":"CC BY-SA 4.0","terms":"https://creativecommons.org/licenses/by-sa/4.0"},
  {"id":64107,"name":"Alcatraz Island","kind":"Historic island","point":[-122.42277778,37.82666667],"file":"Alcatraz_2021.jpg","artist":"Chris6d","license":"CC BY-SA 4.0","terms":"https://creativecommons.org/licenses/by-sa/4.0"},
  {"id":507113,"name":"Palace of Fine Arts","kind":"Architecture","point":[-122.44833333,37.80277778],"file":"Palace_of_Fine_Arts_(16794p).jpg","artist":"Rhododendrites","license":"CC BY-SA 4.0","terms":"https://creativecommons.org/licenses/by-sa/4.0"},
  {"id":415576,"name":"Golden Gate Park","kind":"City park","point":[-122.47694444,37.76972222],"file":"California-06241_-_In_front_of_museum_(20449897948).jpg","artist":"Dennis G. Jarvis","license":"CC BY-SA 2.0","terms":"https://creativecommons.org/licenses/by-sa/2.0"},
  {"id":1009121,"name":"Painted Ladies","kind":"Victorian houses","point":[-122.43305556,37.77638889],"file":"Painted_Ladies_San_Francisco_January_2013_panorama_2.jpg","artist":"King of Hearts","license":"CC BY-SA 3.0","terms":"https://creativecommons.org/licenses/by-sa/3.0"},
  {"id":391011,"name":"Coit Tower","kind":"Observation tower","point":[-122.40583333,37.8025],"file":"Coit_Tower_1.jpg","artist":"Ryan Schwark","license":"CC0","terms":"https://creativecommons.org/publicdomain/zero/1.0/deed.en"},
  {"id":1774164,"name":"Ferry Building","kind":"Historic terminal","point":[-122.3937,37.7955],"file":"Ferry_Building_San_Francisco_from_Hyatt_Regency_with_R-Evolution_and_Bay_Bridge_2026_dllu.jpg","artist":"Daniel Lu (User:dllu)","license":"CC BY-SA 4.0","terms":"https://creativecommons.org/licenses/by-sa/4.0"},
  {"id":920306,"name":"San Francisco City Hall","kind":"Civic landmark","point":[-122.41914,37.77919],"file":"San_Francisco_City_Hall_2.JPG","artist":"Sanfranman59","license":"CC BY-SA 3.0","terms":"https://creativecommons.org/licenses/by-sa/3.0"},
  {"id":1507695,"name":"Pier 39","kind":"Waterfront","point":[-122.4104,37.81],"file":"Pier_39_in_2021.jpg","artist":"Chris6d","license":"CC BY-SA 4.0","terms":"https://creativecommons.org/licenses/by-sa/4.0"},
  {"id":60868,"name":"Transamerica Pyramid","kind":"Skyscraper","point":[-122.4028,37.7952],"file":"Transamerica_Pyramid_from_Coit_Tower.jpg","artist":"Supercarwaar","license":"CC BY-SA 4.0","terms":"https://creativecommons.org/licenses/by-sa/4.0"}
]

export function highlights() {
  return {type: 'FeatureCollection', featured: true, features: places.map(place => {
    const image = {value: './static/places/' + place.id + '.jpg'}
    return {
      type: 'Feature', geometry: {type: 'Point', coordinates: place.point},
      properties: {
        idx: place.name, label: {value: place.name}, kind: place.kind, image, thumbnail: image,
        wikiPageID: {value: String(place.id)}, link: {value: 'https://en.wikipedia.org/?curid=' + place.id},
        abstract: {value: ''}, featured: true
      }
    }
  })}
}

export function samePlace(a, b) {
  const first = a.properties
  const second = b.properties
  if (!first || !second) return false
  const id = first.wikiPageID && first.wikiPageID.value
  if (id && second.wikiPageID && second.wikiPageID.value) return id === second.wikiPageID.value
  return first.link.value === second.link.value || first.idx === second.idx
}
