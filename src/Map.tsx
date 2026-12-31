import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import L from 'leaflet'
import { Circle, CircleMarker, MapContainer, Marker, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import BaseTiles, { type BasemapStatus } from './Basemap'
import {
  ArrowRight,
  Building2,
  Check,
  CloudRain,
  Crosshair,
  Droplets,
  Layers,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Waves,
  X,
} from 'lucide-react'
import { useData } from './contexts/store'
import {
  type Building,
  type Zone,
  atZone,
  explain,
  inspection,
  litres,
  number,
  pct,
  priority,
  remaining,
  title,
} from './lib/domain'
import { RiskBadge, Status } from './ui'
import 'leaflet/dist/leaflet.css'
import './map.css'

type Point = { lat: number; lng: number }
type Focus =
  | { kind: 'zone'; value: Zone }
  | { kind: 'building'; value: Building }
  | { kind: 'point'; value: Point & { name: string } }
const coords = (p: Point): [number, number] => [p.lat, p.lng]
function pin(color: string, kind: 'risk' | 'building', offset = false) {
  const shape =
    kind === 'building'
      ? '<path d="M5 21V3h14v18M3 21h18M9 7h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1m-4 6v-3h2v3"/>'
      : '<path d="M3 9q2-2 4.5 0t4.5 0 4.5 0T21 9M3 15q2-2 4.5 0t4.5 0 4.5 0T21 15"/>'
  return L.divIcon({
    className: 'map-marker ' + color + (offset ? ' offset' : ''),
    iconSize: offset ? [23, 23] : [34, 40],
    iconAnchor: offset ? [-8, 46] : [17, 39],
    tooltipAnchor: offset ? [20, -48] : [0, -39],
    html: `<div><svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">${shape}</svg></div>`,
  })
}
function ZoomEvents({ onZoom, close }: { onZoom: (zoom: number) => void; close: () => void }) {
  const m = useMapEvents({ zoomend: () => onZoom(m.getZoom()), click: close })
  return null
}
function ChoosePoint({ coords: point, change }: { coords: Point; change: (p: Point) => void }) {
  const map = useMapEvents({ click: (e) => change({ lat: e.latlng.lat, lng: e.latlng.wrap().lng }) })
  useEffect(() => {
    map.panTo(coords(point))
  }, [map, point])
  return <Marker position={coords(point)} icon={pin('building', 'building')} />
}
export function PinPicker(props: { coords: Point; change: (p: Point) => void }) {
  return (
    <div className="picker">
      <small>Click the map to place your building.</small>
      <MapContainer center={coords(props.coords)} zoom={14} scrollWheelZoom={false}>
        <BaseTiles />
        <ChoosePoint {...props} />
      </MapContainer>
    </div>
  )
}
function Camera({
  places,
  focus,
  fit,
  offline,
}: {
  places: Zone[]
  focus: Focus | null
  fit: number
  offline: boolean
}) {
  const map = useMap()
  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize()
      if (focus) {
        const level = offline ? 7 : focus.kind === 'point' ? 12 : focus.kind === 'zone' ? 13 : 16
        const n = map.getSize()
        const offset = n.x > 780 ? L.point(155, 0) : L.point(0, n.y * 0.145)
        map.flyTo(map.unproject(map.project(coords(focus.value), level).add(offset), level), level, {
          duration: 0.72,
        })
      } else if (places.length) {
        map.fitBounds(L.latLngBounds(places.map(coords)), {
          maxZoom: 12,
          paddingTopLeft: [55, 100],
          paddingBottomRight: [60, 70],
          animate: false,
        })
      }
    }, 40)
    return () => window.clearTimeout(timer)
  }, [map, focus, places, fit, offline])
  return null
}
function ZoneDetail({
  zone: z,
  publicView,
  choose,
}: {
  zone: Zone
  publicView: boolean
  choose: (f: Focus) => void
}) {
  const p = z.prediction
  const { selectCity, zones, areas, buildings, sites } = useData()
  const localZones = (publicView ? zones : areas).filter((area) => area.city === z.city)
  const localSites = (publicView ? buildings : sites).filter((b) => b.zone_id === z.id)
  return (
    <>
      <small className="overline">MONITORING ZONE</small>
      <h2>{z.name}</h2>
      <p>{z.city} · Simulated inputs</p>
      {localZones.length > 1 && (
        <select
          aria-label="Zone in city"
          value={z.id}
          onChange={(e) =>
            choose({ kind: 'zone', value: localZones.find((zone) => zone.id === +e.target.value)! })
          }
          className="zone-choices"
        >
          {localZones.map((zone) => (
            <option key={zone.id} value={zone.id}>
              {zone.name} · {title(zone.prediction.level)} risk
            </option>
          ))}
        </select>
      )}
      <div className="risk-title">
        <RiskBadge level={p.level} />
        <b>{pct(p.confidence)} model confidence</b>
      </div>
      <div className="details">
        <div>
          <span>24-hour rain</span>
          <b>{z.rainfall} mm</b>
        </div>
        <div>
          <span>Rain intensity</span>
          <b>{z.intensity} mm/h</b>
        </div>
        <div>
          <span>Past waterlogging</span>
          <b>{z.frequency} events / 5 yrs</b>
        </div>
        <div>
          <span>Drainage</span>
          <b>{z.drainage} mm/h</b>
        </div>
        <div>
          <span>Elevation</span>
          <b>{z.elevation} m</b>
        </div>
        <div>
          <span>Vulnerability</span>
          <b>{z.vulnerability} / 1</b>
        </div>
      </div>
      <h3>Why this risk?</h3>
      <p>{explain(p)}</p>
      <div className={'inspection ' + p.level}>
        <ShieldCheck />
        <div>
          <b>{priority(p.level)} inspection</b>
          <p>{inspection(p.level)}</p>
        </div>
      </div>
      <Link
        to={'/app/risk?zone=' + z.id}
        onClick={() => {
          if (publicView) selectCity()
        }}
        className="text-link"
      >
        Test a scenario <ArrowRight />
      </Link>
      {localSites.length > 0 && (
        <div className="zone-sites">
          <h3>Registered buildings</h3>
          {localSites.map((b) => (
            <button key={b.id} onClick={() => choose({ kind: 'building', value: b })}>
              <Building2 size={16} />
              {b.name}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
function BuildingDetail({ b }: { b: Building }) {
  const { workspace, zones, selectBuilding } = useData()
  return (
    <>
      <small className="overline">{b.sample ? 'EXAMPLE ' : ''}BUILDING</small>
      <h2>{b.name}</h2>
      <p>
        {b.location}, {atZone(b, zones).city}
      </p>
      <div className="details">
        <div>
          <span>Storage</span>
          <b>{litres(b.storage)}</b>
        </div>
        <div>
          <span>Capacity</span>
          <b>{litres(b.capacity)}</b>
        </div>
        <div>
          <span>Rooftop</span>
          <b>{number(b.area)} m²</b>
        </div>
        <div>
          <span>Supply · {number(remaining(b))} days</span>
          <Status target={workspace.target_days} days={remaining(b)} />
        </div>
      </div>
      <Link className="text-link" to="/app/overview" onClick={() => selectBuilding(b.id)}>
        Building overview <ArrowRight />
      </Link>
    </>
  )
}
export default function LiveMap({ publicView = false }: { publicView?: boolean }) {
  const data = useData()
  const zones = publicView ? data.zones : data.areas,
    buildings = publicView ? data.buildings : data.sites
  const [params, setParams] = useSearchParams()
  const [point, setPoint] = useState<Extract<Focus, { kind: 'point' }> | null>(null)
  const [query, setQuery] = useState(''),
    [risk, setRisk] = useState(''),
    [layout, setLayout] = useState(false),
    [searching, setSearching] = useState(false)
  const [showSites, setShowSites] = useState(true),
    [rain, setRain] = useState(false),
    [water, setWater] = useState(true),
    [light, setLight] = useState(false)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [fit, setFit] = useState(0)
  const [zoom, setZoom] = useState(5),
    [tiles, setTiles] = useState<BasemapStatus>('loading'),
    [retry, setRetry] = useState(0)
  const map = useRef<L.Map | null>(null)
  const wantedZone = params.get('zone'),
    wantedSite = params.get('building')
  const selection = useMemo<Focus | null>(() => {
    const zone = zones.find((s) => String(s.id) === wantedZone),
      b = buildings.find((s) => String(s.id) === wantedSite)
    return zone ? { kind: 'zone', value: zone } : b ? { kind: 'building', value: b } : point
  }, [zones, buildings, wantedZone, wantedSite, point])
  function focus(f: Focus | null) {
    setSearching(false)
    setLayout(false)
    setError('')
    setPoint(f?.kind === 'point' ? f : null)
    setQuery('')
    if (f?.kind === 'zone') {
      if (risk !== f.value.prediction.level) setRisk('')
      if (!rain) setWater(true)
      setParams({ zone: String(f.value.id) }, { replace: true })
    } else if (f?.kind === 'building') {
      setShowSites(true)
      if (risk !== atZone(f.value, data.zones).prediction.level) setRisk('')
      setParams({ building: String(f.value.id) }, { replace: true })
    } else if (wantedZone || wantedSite) setParams({}, { replace: true })
    setFit((v) => v + 1)
  }
  const matching = (s: string) => s.toLowerCase().includes(query.trim().toLowerCase())
  const hits: Focus[] = [
    ...zones
      .filter((z) => matching(z.city + ' ' + z.name))
      .map((z) => ({ kind: 'zone' as const, value: z })),
    ...buildings
      .filter((b) => matching(b.name + ' ' + b.location))
      .map((b) => ({ kind: 'building' as const, value: b })),
  ]
  async function search(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!query.trim()) {
      setSearching(true)
      document.querySelector<HTMLInputElement>('.map-search input')?.focus()
      return
    }
    if (hits.length) {
      focus(hits[0])
      return
    }
    const pair = query
      .trim()
      .split(/\s*,\s*/)
      .map(Number)
    if (pair.length === 2 && Math.abs(pair[0]) <= 90 && Math.abs(pair[1]) <= 180) {
      focus({ kind: 'point', value: { lat: pair[0], lng: pair[1], name: query } })
      return
    }
    setBusy(true)
    setSearching(false)
    setError('')
    try {
      const response = await fetch(
        'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' +
          encodeURIComponent(query.trim()),
        { signal: AbortSignal.timeout(8500) },
      )
      const [point] = await response.json()
      if (!point) setError('No location found. Search a supported city or enter latitude, longitude.')
      else
        focus({
          kind: 'point',
          value: { name: point.display_name, lat: Number(point.lat), lng: Number(point.lon) },
        })
    } catch {
      setError('Place lookup is unavailable. Search a monitoring zone, building or coordinates instead.')
    } finally {
      setBusy(false)
    }
  }
  function locate() {
    if (!navigator.geolocation) {
      setError('Location is not available in this browser.')
      return
    }
    setBusy(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false)
        focus({
          kind: 'point',
          value: { lat: pos.coords.latitude, lng: pos.coords.longitude, name: 'Your location' },
        })
      },
      () => {
        setBusy(false)
        setError('Location unavailable. Allow location access or use search.')
      },
      { timeout: 10000 },
    )
  }
  const shown = useMemo(() => zones.filter((z) => !risk || z.prediction.level === risk), [zones, risk])
  const compact = zoom < 9
  const severity = { low: 1, moderate: 2, high: 3 }
  // At national scale co-located zones share one pin, coloured by the highest risk.
  const mainZone = compact
    ? [...shown]
        .sort((a, b) => severity[b.prediction.level] - severity[a.prediction.level])
        .filter((z, i, list) => list.findIndex((v) => v.city === z.city) === i)
    : shown
  const markers =
    selection?.kind === 'zone' && compact
      ? mainZone.map((z) => (z.city === selection.value.city ? selection.value : z))
      : mainZone
  const visibleSites = buildings.filter((b) => shown.some((z) => z.id === b.zone_id))
  const cityOf = (b: Building) => atZone(b, data.zones).city
  const sitePins = compact
    ? visibleSites
        .filter((b, i) => visibleSites.findIndex((v) => cityOf(v) === cityOf(b)) === i)
        .map((b) =>
          selection?.kind === 'building' && cityOf(selection.value) === cityOf(b) ? selection.value : b,
        )
    : visibleSites
  function labelPlacement(z: Zone) {
    const marker = L.CRS.EPSG3857.latLngToPoint(L.latLng(coords(z)), zoom)
    const adjacent = markers
      .filter((other) => other.id !== z.id)
      .map((other) => L.CRS.EPSG3857.latLngToPoint(L.latLng(coords(other)), zoom).subtract(marker))
    const east = adjacent.some((delta) => delta.x > 0 && delta.x < 95 && Math.abs(delta.y) < 32)
    const west = adjacent.some((delta) => delta.x <= 0 && delta.x > -95 && Math.abs(delta.y) < 32)
    return east && west ? 'bottom' : east ? 'left' : 'right'
  }
  return (
    <div className={'map-stage ' + (zoom < 5 ? 'small-scale' : '')}>
      <MapContainer
        ref={map}
        center={coords(zones[0])}
        zoom={5}
        minZoom={2}
        maxZoom={19}
        zoomControl={false}
        zoomSnap={0.5}
        className="map-canvas"
      >
        <BaseTiles key={String(light) + retry} light={light} report={setTiles} />
        <Camera
          places={shown.length ? shown : zones}
          focus={selection}
          fit={fit}
          offline={tiles === 'offline'}
        />
        <ZoomEvents
          onZoom={setZoom}
          close={() => {
            setLayout(false)
            setSearching(false)
          }}
        />
        {markers.map((z) => (
          <Fragment key={z.id}>
            {rain && (
              <>
                <Circle
                  center={coords(z)}
                  radius={1200 + z.rainfall * 60}
                  pathOptions={{
                    fillColor: '#1876ed',
                    fillOpacity: 0.22,
                    weight: 1.5,
                    color: '#1a80db',
                  }}
                  eventHandlers={{ click: () => focus({ kind: 'zone', value: z }) }}
                />
                <Marker
                  position={coords(z)}
                  icon={L.divIcon({
                    className: 'rain-symbol',
                    html: `<span>${number(z.rainfall)} mm</span>`,
                    iconAnchor: [labelPlacement(z) === 'left' ? 62 : 6, water ? 74 : 14],
                    iconSize: [60, 28],
                  })}
                  eventHandlers={{ click: () => focus({ kind: 'zone', value: z }) }}
                />
              </>
            )}
            {water && (
              <Marker
                position={coords(z)}
                icon={pin(z.prediction.level, 'risk')}
                title={z.name + ', ' + z.city}
                zIndexOffset={400}
                eventHandlers={{ click: () => focus({ kind: 'zone', value: z }) }}
              >
                {tiles === 'offline' && zoom >= 4 ? (
                  <Tooltip
                    key={zoom + labelPlacement(z)}
                    permanent
                    className="atlas-label"
                    direction={labelPlacement(z)}
                    offset={[0, labelPlacement(z) === 'bottom' ? 37 : 26]}
                  >
                    {compact ? z.city : z.name}
                  </Tooltip>
                ) : (
                  <Tooltip direction="top">
                    {z.city} · {z.name}
                    <br />
                    {title(z.prediction.level)} model risk
                  </Tooltip>
                )}
              </Marker>
            )}
          </Fragment>
        ))}
        {showSites &&
          sitePins.map((b) => (
            <Marker
              key={b.id}
              position={coords(b)}
              icon={pin(
                'building',
                'building',
                water &&
                  (compact || markers.some((z) => L.latLng(coords(b)).distanceTo(coords(z)) < 500)),
              )}
              zIndexOffset={650}
              title={b.name}
              eventHandlers={{ click: () => focus({ kind: 'building', value: b }) }}
            >
              <Tooltip direction="top">
                {b.name} · {litres(b.storage)}
              </Tooltip>
            </Marker>
          ))}
        {selection?.kind === 'point' && (
          <CircleMarker
            center={coords(selection.value)}
            radius={9}
            pathOptions={{ color: 'white', weight: 3, fillColor: '#2563EB', fillOpacity: 1 }}
          />
        )}
      </MapContainer>
      <div className="map-tools">
        <div
          className="map-search"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setSearching(false)
          }}
        >
          <form className="map-box" onSubmit={search}>
            <button type="submit" aria-label="Find location">
              <Search />
            </button>
            <input
              type="search"
              value={query}
              placeholder="Search locations"
              aria-label="Search city, zone or building"
              onFocus={() => {
                setSearching(true)
                setLayout(false)
              }}
              onChange={(e) => {
                setQuery(e.target.value)
                setSearching(true)
              }}
            />
          </form>
          {searching && (
            <div className="popover map-hits">
              {hits.length ? (
                hits.map((h) => (
                  <button
                    key={h.kind + coords(h.value).join(',') + h.value.name}
                    onClick={() => focus(h)}
                  >
                    {h.kind === 'zone' ? <MapPin /> : <Building2 />}
                    <span>
                      {h.value.name}
                      <small>{h.kind === 'zone' ? h.value.city : 'Building'}</small>
                    </span>
                  </button>
                ))
              ) : (
                <button
                  onClick={(e) => {
                    void search(e)
                  }}
                >
                  <Search />
                  Search OpenStreetMap
                </button>
              )}
            </div>
          )}
        </div>
        <select
          className="map-box risk-filter"
          aria-label="Risk level"
          value={risk}
          onChange={(e) => {
            setRisk(e.target.value)
            focus(null)
            setWater(true)
          }}
        >
          <option value="">All risks</option>
          {data.model.labels.map((l) => (
            <option key={l} value={l}>
              {title(l)} risk
            </option>
          ))}
        </select>
        <div className="layers-control">
          <button
            className={'map-box ' + (layout ? 'blue-text' : '')}
            aria-label="Map layers"
            aria-expanded={layout}
            onClick={() => setLayout(!layout)}
          >
            <Layers />
            <span>Layers</span>
          </button>
          {layout && (
            <div className="popover layers-pop">
              <h3>Map layers</h3>
              <button role="switch" aria-checked={showSites} onClick={() => setShowSites(!showSites)}>
                <Building2 />
                Buildings<i>{showSites && <Check />}</i>
              </button>
              <button role="switch" aria-checked={rain} onClick={() => setRain(!rain)}>
                <CloudRain />
                Rainfall<i>{rain && <Check />}</i>
              </button>
              <button role="switch" aria-checked={water} onClick={() => setWater(!water)}>
                <Waves />
                Waterlogging risk<i>{water && <Check />}</i>
              </button>
              <hr />
              <button role="switch" aria-checked={light} onClick={() => setLight(!light)}>
                <Layers />
                Light basemap<i>{light && <Check />}</i>
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="map-actions">
        <button
          className="map-box"
          onClick={locate}
          aria-label="Current location"
          title="Current location"
          disabled={busy}
        >
          <LocateFixed />
        </button>
        <button
          className="map-box"
          onClick={() => {
            setRisk('')
            focus(null)
          }}
          aria-label="Fit monitoring zones"
          title="Fit monitoring zones"
        >
          <Crosshair />
        </button>
        <div className="map-box">
          <button aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
            <Plus />
          </button>
          <button aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
            <Minus />
          </button>
        </div>
      </div>
      <div className="map-key map-box">
        <div className="row wrap">
          {water &&
            data.model.labels.map((l) => (
              <span key={l} className={'key-dot ' + l}>
                <i />
                {title(l)}
              </span>
            ))}
          {rain && (
            <span className="blue-text">
              <Droplets />
              24 h rain
            </span>
          )}
          {showSites && (
            <span>
              <Building2 />
              Buildings
            </span>
          )}
          <b>{shown.length} zones</b>
        </div>
        <small>
          {tiles === 'online'
            ? 'Live basemap'
            : tiles === 'loading'
              ? 'Loading tiles'
              : 'Offline boundaries'}{' '}
          · Simulated weather & history · Modelled risk
        </small>
        {compact && water && !selection && (
          <small>City pins show the highest zone risk. Zoom in for individual sites.</small>
        )}
        {tiles === 'offline' && (
          <button className="retry-tiles" onClick={() => setRetry((v) => v + 1)}>
            Retry live map
          </button>
        )}
      </div>
      {selection && (
        <aside key={selection.kind + selection.value.name} className="map-detail card">
          <button
            className="icon-btn close-detail"
            aria-label="Close details"
            onClick={() => focus(null)}
          >
            <X />
          </button>
          {selection.kind === 'zone' ? (
            <ZoneDetail zone={selection.value} publicView={publicView} choose={focus} />
          ) : selection.kind === 'building' ? (
            <BuildingDetail b={selection.value} />
          ) : (
            <>
              <small className="overline">LOCATION</small>
              <h2>{selection.value.name}</h2>
              <p>
                {selection.value.lat.toFixed(5)}, {selection.value.lng.toFixed(5)}
              </p>
              <p>Risk estimates are available only at supported monitoring markers.</p>
            </>
          )}
        </aside>
      )}
      {(error || busy || !shown.length) && (
        <button
          className="map-message"
          onClick={() => {
            setError('')
            if (!shown.length) setRisk('')
          }}
        >
          {busy ? 'Locating…' : error || 'No matching zones. Show all risks.'}
          {!busy && <X size={16} />}
        </button>
      )}
    </div>
  )
}
