import { useState, type FormEvent } from 'react'
import {
  Calculator,
  Check,
  CloudRain,
  Droplets,
  Gauge,
  GlassWater,
  Lightbulb,
  Pencil,
  Timer,
  TrendingUp,
} from 'lucide-react'
import { useData, useActions } from './contexts/store'
import {
  type Building,
  atZone,
  dailyUsage,
  dateLabel,
  forecast,
  gross,
  litres,
  message,
  number,
  pct,
  remaining,
  roofs,
  sum,
  title,
  usable,
} from './lib/domain'
import { ErrorLine, Field, Notice, Progress, Stat, Status } from './ui'
import { WaterChart, DemandChart } from './Charts'
import { NoSites } from './Buildings'

function SiteSelector({ id, change }: { id: number; change: (n: number) => void }) {
  const { sites } = useData()
  return sites.length === 1 ? (
    <b>{sites[0].name}</b>
  ) : (
    <select aria-label="Building for analysis" value={id} onChange={(e) => change(+e.target.value)}>
      {sites.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </select>
  )
}
function CalculatorCard({ b }: { b: Building }) {
  const { zones, mutate, notify } = useData()
  const z = atZone(b, zones)
  const [rain, setRain] = useState(String(z.rainfall)),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  const mm = Math.max(0, Number(rain) || 0),
    harvest = gross(b, mm),
    added = usable(b, mm)
  async function record(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErr('')
    try {
      await mutate('buildings', 'PUT', { id: b.id, version: b.version, action: 'harvest', rainfall: mm })
      notify(litres(added) + ' collected · storage updated')
      setRain('')
    } catch (e) {
      setErr(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="card panel stack calculator" onSubmit={record}>
      <div className="row">
        <Calculator className="blue-text" />
        <h2>Harvesting calculator</h2>
      </div>
      <Field
        label="Rainfall (mm)"
        hint={
          'Simulated 24-hour rain in ' +
          z.name +
          ': ' +
          z.rainfall +
          ' mm. Use your own event measurement before recording.'
        }
      >
        <input
          aria-label="Rainfall in millimetres"
          required
          type="number"
          min="0.01"
          max="3000"
          step="0.01"
          value={rain}
          onChange={(e) => setRain(e.target.value)}
        />
      </Field>
      <div className="result-box">
        <span>Potential collection</span>
        <strong>{litres(harvest)}</strong>
        <small>
          {number(mm, 2)} mm × {number(b.area, 2)} m² × {roofs[b.roof].toFixed(2)} ({b.roof})
        </small>
      </div>
      <div className="details">
        <div>
          <span>Free tank capacity</span>
          <b>{litres(b.capacity - b.storage)}</b>
        </div>
        <div>
          <span>Usable collection</span>
          <b className="success-text">{litres(added)}</b>
        </div>
        <div>
          <span>Overflow</span>
          <b>{litres(harvest - added)}</b>
        </div>
        <div>
          <span>Storage after collection</span>
          <b>{litres(b.storage + added)}</b>
        </div>
      </div>
      <ErrorLine text={err} />
      <button className="btn primary compact" disabled={!mm || busy}>
        <Check />
        {busy ? 'Recording…' : 'Record collection'}
      </button>
    </form>
  )
}
export default function Water() {
  const { sites, workspace } = useData()
  const { open } = useActions()
  const [id, setId] = useState(0)
  const b = sites.find((s) => s.id === id) || sites[0]
  if (!b) return <NoSites />
  return (
    <div className="view-stack">
      <div className="stats four">
        <Stat
          name="Available water"
          icon={Droplets}
          value={litres(sum(sites, (s) => s.storage))}
          tone="mint"
        >
          {pct(sum(sites, (s) => s.storage) / sum(sites, (s) => s.capacity))} of capacity
        </Stat>
        <Stat name="Total tank capacity" icon={Gauge} value={litres(sum(sites, (s) => s.capacity))}>
          {sites.length} building{sites.length === 1 ? '' : 's'}
        </Stat>
        <Stat
          name="Water collected"
          icon={CloudRain}
          value={litres(sum(sites, (s) => sum(s.records, (r) => r.collected)))}
          tone="sky-blue"
        >
          Recorded history
        </Stat>
        <Stat name="Daily use" icon={GlassWater} value={litres(sum(sites, forecast))} tone="apricot">
          Forecast across this view
        </Stat>
      </div>
      <div className="row between wrap">
        <h2>Building water balance</h2>
        <SiteSelector id={b.id} change={setId} />
      </div>
      <div className="grid-wide water-pair">
        <div className="view-stack">
          <section className="card panel balance">
            <div className="row between">
              <div>
                <small>Tank storage · {b.name}</small>
                <h2>
                  {litres(b.storage)} <small>/ {litres(b.capacity)}</small>
                </h2>
              </div>
              <Status days={remaining(b)} target={workspace.target_days} />
            </div>
            <Progress ratio={b.storage / b.capacity} green />
            <div className="row between wrap">
              <small>
                {pct(b.storage / b.capacity)} full · {number(remaining(b))} days left
              </small>
              <div className="row wrap">
                <button className="btn secondary compact" onClick={() => open('storage', b)}>
                  <Pencil />
                  Update storage
                </button>
                <button className="btn primary compact" onClick={() => open('usage', b)}>
                  Log consumption
                </button>
              </div>
            </div>
          </section>
          <WaterChart sites={[b]} />
        </div>
        <CalculatorCard b={b} key={b.id} />
      </div>
      <section className="card panel table-card">
        <div className="panel-head">
          <h2>Water history · {b.name}</h2>
          <small>Daily entries and monthly summaries</small>
        </div>
        <div className="table-wrap log-table">
          <table>
            <thead>
              <tr>
                <th>Date (UTC)</th>
                <th>Record</th>
                <th>Rainfall</th>
                <th>Collected</th>
                <th>Consumed</th>
                <th>End storage</th>
              </tr>
            </thead>
            <tbody>
              {[...b.records].reverse().map((r, i) => (
                <tr key={i}>
                  <td>{dateLabel(r.date, r.kind === 'summary')}</td>
                  <td>{title(r.kind)}</td>
                  <td>{r.rainfall === null ? '—' : number(r.rainfall, 2) + ' mm'}</td>
                  <td>{litres(r.collected)}</td>
                  <td>{r.usage === null ? '—' : litres(r.usage)}</td>
                  <td>{litres(r.storage)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
function Savings({ b }: { b: Building }) {
  const { workspace } = useData()
  const [saving, setSaving] = useState(15)
  const daily = forecast(b),
    days = remaining(b),
    target = workspace.target_days
  const reduced = (daily * (100 - saving)) / 100
  const deficit = Math.max(0, target * reduced - b.storage)
  const goal = b.storage / target
  return (
    <section className="panel card stack savings">
      <div className="row">
        <Lightbulb className="success-text" />
        <h2>Conservation plan</h2>
      </div>
      <div className="row between">
        <span>Reduce consumption by</span>
        <b>{saving}%</b>
      </div>
      <input
        type="range"
        min={0}
        max={60}
        value={saving}
        aria-label="Reduce consumption percentage"
        onChange={(e) => setSaving(+e.target.value)}
      />
      <div className="result-box mint">
        <span>Supply after savings</span>
        <strong>{number(b.storage / reduced)} days</strong>
        <small>
          Save {litres(daily - reduced)}/day · {litres((daily - reduced) / b.occupants)} per occupant
        </small>
      </div>
      <p>
        {days < target
          ? `To reach ${target} days without refilling, limit daily use to ${litres(goal)} (${litres(goal / b.occupants)} per occupant).`
          : `Current storage meets the ${target}-day reserve. A ${saving}% reduction saves ${litres((daily - reduced) * target)} over that period.`}
      </p>
      {deficit > 0 && (
        <p>
          At this savings level, plan to replenish {litres(deficit)}.
          {deficit > b.capacity - b.storage
            ? ' Schedule more than one fill or stagger top-ups as space opens.'
            : ` That is equivalent to ${number(deficit / (b.area * roofs[b.roof]), 2)} mm of rooftop rain.`}
        </p>
      )}
      {daily > b.consumption && (
        <small>
          Recent use is {pct((daily - b.consumption) / b.consumption)} above the registered baseline.
          Check for leaks or a change in occupancy.
        </small>
      )}
    </section>
  )
}
export function Optimisation() {
  const { sites, workspace } = useData()
  const [id, setId] = useState(0)
  const ordered = [...sites].sort((a, b) => remaining(a) - remaining(b))
  const b = sites.find((s) => s.id === id) || ordered[0]
  if (!b) return <NoSites />
  const periods = dailyUsage(b).length,
    target = workspace.target_days
  return (
    <div className="view-stack">
      <div className="row between wrap">
        <h2>Supply forecast</h2>
        <SiteSelector id={b.id} change={setId} />
      </div>
      <div className="stats four">
        <Stat icon={Droplets} tone="mint" name="Available water" value={litres(b.storage)}>
          {pct(b.storage / b.capacity)} of tank
        </Stat>
        <Stat icon={GlassWater} name="Expected daily use" value={litres(b.consumption)}>
          Registered baseline
        </Stat>
        <Stat icon={TrendingUp} name="Forecast demand" value={litres(forecast(b)) + '/day'}>
          {litres(forecast(b) * target)} in {target} days
        </Stat>
        <Stat icon={Timer} name="Estimated supply" tone="apricot" value={number(remaining(b)) + ' days'}>
          <Status days={remaining(b)} target={target} />
        </Stat>
      </div>
      <div className="grid-wide">
        <DemandChart site={b} />
        <Savings b={b} key={b.id} />
      </div>
      <Notice>
        Days remaining = {litres(b.storage)} ÷ {litres(forecast(b))}/day.{' '}
        {periods
          ? `Forecast uses the moving average of the last ${periods} logged day${periods === 1 ? '' : 's'} (up to seven).`
          : 'No usage logs yet, so the forecast uses registered daily consumption.'}{' '}
        Below {target} days is a warning; below {target / 2} is critical. No future rain is assumed.
      </Notice>
      <section className="card panel table-card">
        <div className="panel-head">
          <h2>Shortage outlook</h2>
          <small>Ordered by days remaining</small>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Building</th>
                <th>Available</th>
                <th>Daily forecast</th>
                <th>{target}-day shortfall</th>
                <th>Days left</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((s) => (
                <tr key={s.id}>
                  <td>
                    <button
                      className="text-link"
                      onClick={() => {
                        setId(s.id)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                    >
                      {s.name}
                    </button>
                  </td>
                  <td>{litres(s.storage)}</td>
                  <td>{litres(forecast(s))}</td>
                  <td>{litres(Math.max(0, forecast(s) * target - s.storage))}</td>
                  <td>{number(remaining(s))}</td>
                  <td>
                    <Status days={remaining(s)} target={target} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
