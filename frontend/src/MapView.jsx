import { useEffect, useRef, useState } from 'react'

// Inisialisasi Leaflet hanya ketika CDN dapat diakses.
let leaflet
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L)
  if (!leaflet) {
    leaflet = new Promise((resolve, reject) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      const script = document.createElement('script')
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
      script.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
      script.crossOrigin = 'anonymous'
      let count = 0
      const ready = () => { if (++count === 2) resolve(window.L) }
      link.onload = script.onload = ready
      link.onerror = script.onerror = reject
      document.head.append(link, script)
    })
  }
  return leaflet
}

export default function MapView({ list, active, select, children }) {
  const host = useRef(null)
  const [map, setMap] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [offline, setOffline] = useState(Boolean(window.BEGELAMANG_PREVIEW))

  useEffect(() => {
    if (offline) return
    let stopped = false, instance, watcher
    const fail = () => { if (!stopped) setOffline(true) }
    const timer = setTimeout(fail, 10000)
    loadLeaflet().then(L => {
      if (stopped) return
      instance = L.map(host.current, { zoomControl: false, scrollWheelZoom: false })
        .setView([-8.55,116.35], 10)
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 18
      })
      let failures = 0
      tiles.on('tileload', () => { clearTimeout(timer); failures = 0 })
      tiles.on('tileerror', () => { if (++failures >= 5) fail() })
      tiles.addTo(instance)
      watcher = new ResizeObserver(() => instance.invalidateSize())
      watcher.observe(host.current)
      setMap(instance)
    }).catch(fail)
    return () => {
      stopped = true
      clearTimeout(timer)
      watcher?.disconnect()
      instance?.remove()
    }
  }, [offline])

  useEffect(() => {
    if (!map || offline) return
    const L = window.L
    const group = L.layerGroup().addTo(map)
    list.forEach((p,i) => {
      const icon = L.divIcon({
        className: p.id === active?.id ? 'poi chosen' : 'poi',
        html: '<span>' + (i + 1) + '</span>', iconSize: [36,36], iconAnchor: [18,36]
      })
      L.marker([p.lat,p.lng], { icon, title: p.name, alt: p.name, zIndexOffset: p.id===active?.id?900:0 })
        .on('click', () => select(p.id)).addTo(group)
    })
    if (active) map.panTo([active.lat,active.lng])
    return () => group.remove()
  }, [map, list, active, select, offline])

  function reset() {
    setZoom(1)
    if (!map || offline) return
    if (list.length) map.fitBounds(list.map(p => [p.lat,p.lng]), { padding:[66,96], maxZoom:12 })
    else map.setView([-8.55,116.35], 10)
  }
  useEffect(() => {
    if (!map || offline) return
    if (list.length) map.fitBounds(list.map(p => [p.lat,p.lng]), { padding:[66,96], maxZoom:12 })
    else map.setView([-8.55,116.35],10)
  }, [map, list, offline])

  function resize(step) {
    if (offline) setZoom(z => Math.max(1,Math.min(3,z+step*.5)))
    else if (step > 0) map?.zoomIn()
    else map?.zoomOut()
  }
  const coords = p => [(p.lng-115.86)*100,(-p.lat-8.08)*100]
  const center = active ? coords(active) : [50,50]
  return <section className="map-section" aria-label="Peta Lombok">
    <div className="map-container" ref={host} hidden={offline} />
    {offline && <div className="atlas" style={{transform:'scale('+zoom+')',transformOrigin:center.join('% ')+'%'}}>
      <img src={window.BEGELAMANG_ISLAND || '/island.svg'} alt="Ilustrasi Pulau Lombok"/>
      {list.map((p,i) => {
        const [x,y]=coords(p)
        return <button key={p.id} className={'poi '+(p===active?'chosen':'')} aria-label={p.name}
          onClick={()=>select(p.id)} style={{left:x+'%',top:y+'%',transform:'translate(-50%,-100%) scale('+(1/zoom)+')'}}>
          <span>{i+1}</span>
        </button>
      })}
    </div>}
    {children}
    <div className="map-controls">
      <button aria-label="Perbesar" onClick={()=>resize(1)}>+</button>
      <button aria-label="Perkecil" onClick={()=>resize(-1)}>−</button>
      <button aria-label="Tampilkan semua lokasi" onClick={reset}>◎</button>
    </div>
    {offline && <small className="map-attribution">Peta ilustrasi · Lokasi perkiraan</small>}
  </section>
}
