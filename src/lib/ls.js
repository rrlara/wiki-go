// Storage can throw even when reading the window.localStorage property.
export function readList(key) {
  try {
    const items = JSON.parse(window.localStorage.getItem(key) || '[]')
    return Array.isArray(items) ? items : []
  } catch (error) {
    return []
  }
}

export function saveList(key, items) {
  try {
    window.localStorage.setItem(key, JSON.stringify(items))
    return true
  } catch (error) {
    return false
  }
}

export function launchView() {
  try {
    const parts = (window.localStorage.getItem('launchLocation') || '').split(',')
    const [lat, lng, zoom] = parts.map(Number)
    if (parts.length === 3 && parts.every(part => part.trim() !== '') &&
        Math.abs(lat) <= 85 && Math.abs(lng) <= 180 && zoom >= 0 && zoom <= 22) {
      return {center: [lng, lat], zoom}
    }
  } catch (error) {
    // The map still works without a saved viewport.
  }
  return {center: [-101.8, 19.6], zoom: 1.36}
}
