import { useEffect, useRef, useState } from 'react'
import { GeoJSON, Pane, TileLayer } from 'react-leaflet'
import type { FeatureCollection } from 'geojson'

export type BasemapStatus = 'loading' | 'online' | 'offline'
let geography: Promise<FeatureCollection> | undefined
function Atlas() {
  const [geometry, setGeometry] = useState<FeatureCollection>()
  useEffect(() => {
    // Natural Earth country boundaries via world-atlas. This underlay is independent of the tile servers.
    geography ??= fetch('/geography.geojson').then((r) => r.json())
    void geography.then(setGeometry).catch(() => {
      geography = undefined
    })
  }, [])
  return geometry ? (
    <Pane name="atlas" style={{ zIndex: 145 }}>
      <GeoJSON
        data={geometry}
        interactive={false}
        attribution="Natural Earth"
        style={(f) => ({
          color: '#b5cabd',
          weight: 1.25,
          fillColor: f?.properties?.name === 'India' ? '#f3f8ec' : '#fbfaf4',
          fillOpacity: 1,
        })}
      />
    </Pane>
  ) : null
}
export default function Basemap({
  light = false,
  report,
}: {
  light?: boolean
  report?: (state: BasemapStatus) => void
}) {
  const [source, setSource] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const count = useRef(0)
  const carto = source === 0 ? light : !light
  useEffect(() => {
    if (loaded) {
      report?.('online')
      return
    }
    if (source > 1) {
      report?.('offline')
      return
    }
    report?.('loading')
    const timeout = window.setTimeout(() => setSource(source + 1), 7500)
    return () => window.clearTimeout(timeout)
  }, [loaded, source, report])
  return (
    <>
      {!loaded && <Atlas />}
      {source <= 1 && (
        <TileLayer
          key={source}
          maxZoom={19}
          eventHandlers={{
            tileerror: () => {
              if (++count.current >= 5) {
                count.current = 0
                setLoaded(false)
                setSource(source + 1)
              }
            },
            tileload: () => {
              count.current = 0
              setLoaded(true)
            },
          }}
          attribution={
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' +
            (carto ? ' &copy; <a href="https://carto.com/attributions">CARTO</a>' : '')
          }
          url={
            carto
              ? 'https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png'
              : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
          }
        />
      )}
    </>
  )
}
