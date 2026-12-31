import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  CloudRain,
  Droplets,
  TriangleAlert,
  MapPin,
  Pencil,
  ShieldAlert,
  Timer,
  Waves,
} from 'lucide-react'
import { useData, useActions } from './contexts/store'
import {
  atZone,
  forecast,
  gross,
  litres,
  number,
  pct,
  priority,
  remaining,
  sum,
  title,
  usable,
} from './lib/domain'
import { Progress, RiskBadge, Stat, Status } from './ui'
import { WaterChart } from './Charts'
import { NoSites } from './Buildings'

function ZoneSummary() {
  const { areas, model } = useData()
  const high = areas.filter((z) => z.prediction.level === 'high').length
  const moderate = areas.filter((z) => z.prediction.level === 'moderate').length
  const pct1 = (high / areas.length) * 100,
    pct2 = pct1 + (moderate / areas.length) * 100
  return (
    <section className="card panel zone-summary">
      <div className="panel-head">
        <h2>Zone risk</h2>
        <Link className="text-link" to="/app/map">
          Live Map <ArrowRight />
        </Link>
      </div>
      <div
        className="risk-ring"
        style={{
          background: `conic-gradient(#DC5252 0 ${pct1}%, #F5A623 ${pct1}% ${pct2}%, #22A06B ${pct2}% 100%)`,
        }}
      >
        <div>
          <strong>{areas.length}</strong>
          <small>Zones</small>
        </div>
      </div>
      <div>
        {[...model.labels].reverse().map((level) => (
          <div key={level} className="row between">
            <RiskBadge level={level} />
            <strong>{areas.filter((z) => z.prediction.level === level).length}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}
function LocationInfo() {
  const { building: b, zones } = useData()
  const { open } = useActions()
  if (!b) return null
  const z = atZone(b, zones)
  return (
    <section className="card panel location-info">
      <div className="panel-head">
        <h2>{b.name}</h2>
        <button className="icon-btn" aria-label="Edit building" onClick={() => open('edit', b)}>
          <Pencil />
        </button>
      </div>
      <p>
        <MapPin />
        {b.location}, {z.city}
      </p>
      <div className="details">
        <div>
          <span>Rooftop</span>
          <b>
            {number(b.area, 2)} m² · {title(b.roof)}
          </b>
        </div>
        <div>
          <span>Occupants</span>
          <b>{b.occupants}</b>
        </div>
        <div>
          <span>Tank capacity</span>
          <b>{litres(b.capacity)}</b>
        </div>
        <div>
          <span>Zone risk</span>
          <RiskBadge level={z.prediction.level} />
        </div>
      </div>
      <Link className="text-link" to={'/app/map?building=' + b.id}>
        View location <ArrowRight />
      </Link>
    </section>
  )
}
export default function Overview() {
  const { sites, areas, zones, workspace, building, selectBuilding } = useData()
  const { open } = useActions()
  const nav = useNavigate()
  const high = areas.filter((z) => z.prediction.level === 'high')
  const storage = sum(sites, (b) => b.storage),
    capacity = sum(sites, (b) => b.capacity)
  const potential = sum(sites, (b) => gross(b, atZone(b, zones).rainfall)),
    available = sum(sites, (b) => usable(b, atZone(b, zones).rainfall))
  return (
    <div className="view-stack">
      <div className={'stats ' + (building ? 'four' : 'five')}>
        {!building && (
          <Stat icon={Building2} name="Registered buildings" value={sites.length}>
            {areas.length} monitoring zones
          </Stat>
        )}
        <Stat icon={CloudRain} name="Collection potential" value={litres(potential)} tone="sky-blue">
          {litres(available)} usable · simulated rain
        </Stat>
        <Stat icon={Droplets} name="Available water" value={litres(storage)} tone="mint">
          {capacity ? pct(storage / capacity) + ' of ' + litres(capacity) : 'No tank capacity'}
        </Stat>
        {building ? (
          <>
            <Stat icon={Waves} name="Daily consumption" value={litres(forecast(building))}>
              Forecast daily demand
            </Stat>
            <Stat
              icon={Timer}
              name="Supply remaining"
              value={number(remaining(building)) + ' days'}
              tone="apricot"
            >
              <Status days={remaining(building)} target={workspace.target_days} />
            </Stat>
          </>
        ) : (
          <>
            <Stat
              icon={TriangleAlert}
              name="Facing shortage"
              value={sites.filter((b) => remaining(b) < workspace.target_days).length}
              tone="apricot"
            >
              Below {workspace.target_days} days of supply
            </Stat>
            <Stat icon={ShieldAlert} name="High-risk zones" value={high.length} tone="rose">
              Model-based priority
            </Stat>
          </>
        )}
      </div>
      <div className="grid-wide">
        {sites.length ? <WaterChart sites={sites} /> : <NoSites />}
        {building ? <LocationInfo /> : <ZoneSummary />}
      </div>
      {building ? (
        <div className="card panel quick-ops">
          <div>
            <h2>Water records</h2>
            <small>Update {building.name} for today.</small>
          </div>
          <div className="row wrap">
            <button className="btn secondary compact" onClick={() => open('storage', building)}>
              Update storage
            </button>
            <button className="btn primary compact" onClick={() => open('usage', building)}>
              Log consumption
            </button>
            <Link className="text-link" to="/app/water">
              Harvesting calculator <ArrowRight />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid-even">
          <section className="card panel">
            <div className="panel-head">
              <h2>Building storage</h2>
              <Link to="/app/buildings" className="text-link">
                Buildings <ArrowRight />
              </Link>
            </div>
            {!sites.length && <small>No registered buildings in this view.</small>}
            {[...sites]
              .sort((a, b) => remaining(a) - remaining(b))
              .slice(0, 5)
              .map((b) => (
                <button
                  className="summary-row"
                  key={b.id}
                  onClick={() => {
                    selectBuilding(b.id)
                    nav('/app/water')
                  }}
                >
                  <div>
                    <b>{b.name}</b>
                    <small>
                      {litres(b.storage)} · {number(remaining(b))} days
                    </small>
                  </div>
                  <div className="short-progress">
                    <Progress
                      ratio={b.storage / b.capacity}
                      green={remaining(b) >= workspace.target_days}
                    />
                  </div>
                  <Status days={remaining(b)} target={workspace.target_days} />
                </button>
              ))}
          </section>
          <section className="card panel">
            <div className="panel-head">
              <h2>Priority inspections</h2>
              <Link to="/app/risk" className="text-link">
                Predict risk <ArrowRight />
              </Link>
            </div>
            {[...areas]
              .sort((a, b) => b.prediction.probabilities.high - a.prediction.probabilities.high)
              .slice(0, 5)
              .map((z) => (
                <Link className="summary-row" to={'/app/map?zone=' + z.id} key={z.id}>
                  <MapPin />
                  <div>
                    <b>{z.name}</b>
                    <small>
                      {z.city} · {priority(z.prediction.level)} inspection
                    </small>
                  </div>
                  <RiskBadge level={z.prediction.level} />
                </Link>
              ))}
          </section>
        </div>
      )}
    </div>
  )
}
