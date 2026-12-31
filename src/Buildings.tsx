import { lazy, Suspense, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, Building2, Check, MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Actions, type Operation, useData, useActions } from './contexts/store'
import { Dialog, ErrorLine, Field, Loading, Notice, Progress, Status } from './ui'
import {
  type Building,
  type Roof,
  atZone,
  litres,
  message,
  number,
  remaining,
  roofs,
  title,
  usable,
} from './lib/domain'

const PinPicker = lazy(() => import('./Map').then((m) => ({ default: m.PinPicker })))
type Action = { kind: Operation; site?: Building }
export function ActionProvider({ children }: { children: ReactNode }) {
  const [act, setAct] = useState<Action | null>(null)
  return (
    <Actions.Provider value={{ open: (kind, site) => setAct({ kind, site }) }}>
      {children}
      {act && <BuildingDialog action={act} close={() => setAct(null)} />}
    </Actions.Provider>
  )
}
function BuildingDialog({ action, close }: { action: Action; close: () => void }) {
  const { zones, areas, city, mutate, notify, selectCity, building } = useData()
  const { site: b, kind } = action
  const zone = b ? atZone(b, zones) : areas[0] || zones[0]
  const [coords, setCoords] = useState({ lat: b?.lat ?? zone.lat, lng: b?.lng ?? zone.lng })
  const [zoneId, setZone] = useState(zone.id),
    [roof, setRoof] = useState<Roof>(b?.roof || 'concrete')
  const [capacity, setCapacity] = useState(b ? String(b.capacity) : ''),
    [storage, setStorage] = useState(kind === 'usage' ? '' : String(b?.storage ?? 0))
  const [rain, setRain] = useState('0'),
    [usage, setUsage] = useState(String(b?.consumption ?? ''))
  const [pin, setPin] = useState(false),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false)
  const full = kind === 'add' || kind === 'edit'
  const projected = b ? Math.max(0, b.storage + usable(b, Math.max(0, +rain)) - (+usage || 0)) : 0
  const names = {
    add: 'Register building',
    edit: 'Edit building',
    delete: 'Delete building',
    storage: 'Update storage',
    usage: 'Log consumption',
  }
  const success = {
    add: 'Building registered',
    edit: 'Building updated',
    delete: 'Building deleted',
    storage: 'Storage updated',
    usage: 'Consumption recorded',
  }
  const tooMuch = +storage > +capacity
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    if (tooMuch) {
      setErr('Current storage cannot exceed tank capacity.')
      return
    }
    setBusy(true)
    setErr('')
    const input = Object.fromEntries(new FormData(e.currentTarget))
    try {
      await mutate('buildings', kind === 'add' ? 'POST' : kind === 'delete' ? 'DELETE' : 'PUT', {
        ...input,
        ...coords,
        zone_id: zoneId,
        roof,
        capacity,
        storage,
        usage,
        rainfall: rain,
        action: kind,
        id: b?.id,
        version: b?.version,
      })
      const leavesView = kind === 'edit' && city && zones.find((z) => z.id === zoneId)?.city !== city
      if ((kind === 'delete' && building?.id === b?.id) || leavesView || kind === 'add') selectCity()
      close()
      notify(success[kind])
    } catch (e) {
      setErr(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      name={names[kind]}
      close={() => {
        if (!busy) close()
      }}
      wide={full}
    >
      <form className="stack" onSubmit={submit}>
        {full ? (
          <div className="form-grid">
            <Field label="Building name" className="full-span">
              <input
                name="name"
                required
                maxLength={80}
                defaultValue={b?.name}
                placeholder="Building or property name"
              />
            </Field>
            <Field label="Location">
              <input
                name="location"
                required
                maxLength={140}
                defaultValue={b?.location}
                placeholder="Street or neighbourhood"
              />
            </Field>
            <Field label="Monitoring zone">
              <select
                value={zoneId}
                onChange={(e) => {
                  const z = zones.find((z) => z.id === +e.target.value)!
                  setZone(z.id)
                  setCoords({ lat: z.lat, lng: z.lng })
                }}
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.city} · {z.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="full-span">
              <button type="button" className="text-link" onClick={() => setPin(!pin)}>
                <MapPin size={16} />
                {pin ? 'Hide map' : 'Adjust map pin'} · {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              </button>
              {pin ? (
                <Suspense fallback={<Loading />}>
                  <PinPicker coords={coords} change={setCoords} />
                </Suspense>
              ) : (
                <small className="block mt-1">
                  Defaults to the zone centre. Adjust the pin to mark your building.
                </small>
              )}
            </div>
            <Field label="Rooftop area (m²)">
              <input
                name="area"
                type="number"
                min="0.01"
                max="10000000"
                step="0.01"
                required
                defaultValue={b?.area}
              />
            </Field>
            <Field label="Roof type">
              <select value={roof} onChange={(e) => setRoof(e.target.value as Roof)}>
                {Object.entries(roofs).map(([key, value]) => (
                  <option value={key} key={key}>
                    {title(key)} · {value.toFixed(2)} runoff
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tank capacity (L)">
              <input
                required
                type="number"
                step="0.01"
                min="1"
                max="10000000000"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </Field>
            <Field label="Current storage (L)">
              <input
                required
                type="number"
                step="0.01"
                min="0"
                max={capacity || undefined}
                value={storage}
                onChange={(e) => setStorage(e.target.value)}
              />
              {tooMuch && capacity && <small className="red-text">Must not exceed tank capacity.</small>}
            </Field>
            <Field label="Average daily consumption (L)">
              <input
                name="consumption"
                type="number"
                required
                step="0.01"
                min="0.01"
                max="1000000000"
                defaultValue={b?.consumption}
              />
            </Field>
            <Field label="Occupants">
              <input
                name="occupants"
                type="number"
                min="1"
                max="10000000"
                step="1"
                required
                defaultValue={b?.occupants}
              />
            </Field>
          </div>
        ) : (
          b && (
            <>
              <div className="site-line">
                <Building2 />
                <div>
                  <b>{b.name}</b>
                  <small>
                    {b.location} · {zone.city}
                  </small>
                </div>
              </div>
              {kind === 'delete' ? (
                <p>
                  This removes the building and its entire water history from your workspace. This action
                  cannot be undone.
                </p>
              ) : kind === 'storage' ? (
                <Field label="Current storage (L)" hint={'Capacity: ' + litres(b.capacity)}>
                  <input
                    type="number"
                    min={0}
                    max={b.capacity}
                    value={storage}
                    step="0.01"
                    required
                    onChange={(e) => setStorage(e.target.value)}
                  />
                </Field>
              ) : (
                <>
                  <Field
                    label="Consumption to add today (L)"
                    hint="Multiple entries on the same day are added together."
                  >
                    <input
                      type="number"
                      min="0.01"
                      max="1000000000"
                      step="0.01"
                      value={usage}
                      required
                      onChange={(e) => setUsage(e.target.value)}
                    />
                  </Field>
                  <Field label="New rainfall (mm)" hint="Only include rain not already recorded.">
                    <input
                      type="number"
                      min={0}
                      max={3000}
                      step="0.01"
                      required
                      value={rain}
                      onChange={(e) => setRain(e.target.value)}
                    />
                  </Field>
                  <Notice>
                    Starting at {litres(b.storage)}, adding {litres(usable(b, Math.max(+rain, 0)))} of
                    usable rainwater, then subtracting consumption leaves {litres(projected)}.
                    {+usage > b.storage + usable(b, +rain) &&
                      ' Usage beyond tank storage is treated as external supply.'}
                  </Notice>
                  <Field
                    label="Measured end storage (L) · optional"
                    hint="Leave empty to use the calculated tank level."
                  >
                    <input
                      type="number"
                      min="0"
                      max={b.capacity}
                      step="0.01"
                      placeholder={String(+projected.toFixed(2))}
                      value={storage}
                      onChange={(e) => setStorage(e.target.value)}
                    />
                  </Field>
                </>
              )}
            </>
          )
        )}
        <ErrorLine text={err} />
        <div className="form-actions">
          <button className="btn secondary compact" type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            className={'btn compact ' + (kind === 'delete' ? 'danger' : 'primary')}
            disabled={busy}
          >
            {kind === 'delete' ? <Trash2 /> : <Check />}
            {busy ? 'Saving…' : kind === 'edit' ? 'Save changes' : names[kind]}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
export function NoSites() {
  const { buildings, selectCity, mutate, notify } = useData()
  const { open } = useActions()
  const [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  return (
    <div className="card empty-state">
      <span className="tile blue">
        <Building2 />
      </span>
      <h2>No buildings in this view</h2>
      <p>Register a building to calculate its storage, collection potential and demand.</p>
      <div className="row wrap justify-center">
        <button className="btn primary compact" onClick={() => open('add')}>
          <Plus />
          Add building
        </button>
        {buildings.length ? (
          <button className="btn secondary compact" onClick={() => selectCity()}>
            View all cities
          </button>
        ) : (
          <button
            className="btn secondary compact"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await mutate('workspace', 'POST', {})
                selectCity()
                notify('Examples imported')
              } catch (e) {
                setErr(message(e))
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? 'Loading…' : 'Load example buildings'}
          </button>
        )}
      </div>
      <ErrorLine text={err} />
    </div>
  )
}
export default function Buildings() {
  const { sites, zones, selectBuilding, workspace } = useData()
  const { open } = useActions()
  const nav = useNavigate()
  const [query, setQuery] = useState('')
  const rows = sites.filter((b) =>
    [b.name, b.location, atZone(b, zones).city]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  if (!sites.length) return <NoSites />
  function view(b: Building) {
    selectBuilding(b.id)
    nav('/app/overview')
  }
  return (
    <section className="card panel table-card">
      <div className="panel-head">
        <div>
          <h2>Registered buildings ({sites.length})</h2>
          <small>Choose a building to open its overview.</small>
        </div>
        <div className="filter-input">
          <Search />
          <input
            type="search"
            placeholder="Search buildings"
            aria-label="Search buildings"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div className="table-wrap building-list">
        <table>
          <thead>
            <tr>
              <th>Building / location</th>
              <th>Rooftop</th>
              <th>Tank storage</th>
              <th>Avg. daily use</th>
              <th>Supply status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id}>
                <td>
                  <button className="site-line" onClick={() => view(b)}>
                    <span className="tile blue">
                      <Building2 />
                    </span>
                    <div>
                      <b>{b.name}</b>
                      <small>
                        {b.location}, {atZone(b, zones).city}
                        {b.sample ? ' · Example' : ''}
                      </small>
                    </div>
                  </button>
                </td>
                <td>
                  {number(b.area, 2)} m²<small>{title(b.roof)}</small>
                </td>
                <td>
                  <button
                    className="storage-edit"
                    title="Update storage"
                    onClick={() => open('storage', b)}
                  >
                    {number(b.storage)} / {litres(b.capacity)}
                    <Progress ratio={b.storage / b.capacity} />
                  </button>
                </td>
                <td>
                  {litres(b.consumption)}
                  <small>{b.occupants} occupants</small>
                </td>
                <td>
                  <Status days={remaining(b)} target={workspace.target_days} />
                </td>
                <td>
                  <div className="row table-actions">
                    <button
                      className="icon-btn"
                      title="View building"
                      aria-label={'View ' + b.name}
                      onClick={() => view(b)}
                    >
                      <ArrowUpRight />
                    </button>
                    <button
                      className="icon-btn"
                      title="Edit building"
                      aria-label={'Edit ' + b.name}
                      onClick={() => open('edit', b)}
                    >
                      <Pencil />
                    </button>
                    <button
                      className="icon-btn red-text"
                      title="Delete building"
                      aria-label={'Delete ' + b.name}
                      onClick={() => open('delete', b)}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="py-8 text-center">No buildings match this search.</p>}
    </section>
  )
}
