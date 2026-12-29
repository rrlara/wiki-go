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

export function launchView(home = false) {
  try {
    const parts = (window.localStorage.getItem('launchLocation') || '').split(',')
    const [lat, lng, zoom] = parts.map(Number)
    if (!home && parts.length === 3 && parts.every(part => part.trim() !== '') &&
        Math.abs(lat) <= 85 && Math.abs(lng) <= 180 && zoom > 3.3 && zoom <= 22) {
      return {center: [lng, lat], zoom}
    }
  } catch (error) {
    // The map still works without a saved viewport.
  }
  const desktop = window.innerWidth >= 800
  const offset = desktop ? 192 : 0
  const short = window.innerHeight <= 520
  const height = window.innerHeight
  const span = Math.min(window.innerWidth - 2 * offset, height * (short ? 0.95 : 1.35))
  const scale = Math.max(1850, Math.min(8100, span / (desktop ? 0.147 : 0.127)))
  // Leave room above the northernmost photo marker for the floating search control.
  const top = desktop ? (short ? 125 : 150) : short ? 120 : 178
  const verticalOffset = Math.max(desktop ? 6 : -37, (top - height / 2 + scale * 0.039) * 0.79)
  return {
    center: [-122.437 - offset / scale, 37.796 + verticalOffset / scale],
    zoom: Math.log2(scale * 360 / 512),
    featured: true
  }
}
