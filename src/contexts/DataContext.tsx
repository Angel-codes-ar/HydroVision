import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react'
import { Context, useData, useAuth } from './store'
import {
  type Building,
  type Workspace,
  type ZoneRow,
  type Zone,
  type Model,
  message,
  predict,
  request,
} from '../lib/domain'
import supabase from '../lib/supabase'
import { Loading } from '../ui'

let guestKey = ''
function guest() {
  if (guestKey) return guestKey
  try {
    guestKey = localStorage.getItem('raincheck-key') || ''
  } catch {
    /* private browser */
  }
  if (!guestKey) {
    guestKey = crypto.randomUUID()
    try {
      localStorage.setItem('raincheck-key', guestKey)
    } catch {
      /* session only */
    }
  }
  return guestKey
}
function useStore() {
  const { session, loading: authPending } = useAuth()
  const { pathname } = useLocation()
  const active = pathname.startsWith('/app') || pathname.startsWith('/map')
  const [zones, setZones] = useState<Zone[]>([])
  const [points, setPoints] = useState<ZoneRow[]>([])
  const [model, setModel] = useState<Model | null>(null)
  const [engine, setEngine] = useState('')
  const [buildings, setBuildings] = useState<Building[]>([])
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [geoError, setGeoError] = useState('')
  const [error, setError] = useState('')
  const [loadedFor, setLoadedFor] = useState('')
  const [selected, setSelected] = useState<{ mode: 'city' | 'building'; key: string }>({
    mode: 'city',
    key: '',
  })
  const [toast, setToast] = useState('')
  const timer = useRef(0)
  function notify(msg: string) {
    window.clearTimeout(timer.current)
    setToast(msg)
    timer.current = window.setTimeout(() => setToast(''), 3600)
  }
  const loadZones = useCallback(async () => {
    try {
      const rows = await request<ZoneRow[]>('zones')
      setPoints(rows)
      const result = await predict(rows)
      setGeoError('')
      setModel(result.meta)
      setEngine(result.engine)
      setZones(rows.map((z, i) => ({ ...z, prediction: result.predictions[i] })))
    } catch (e) {
      setGeoError(message(e))
    }
  }, [])
  useEffect(() => {
    const start = window.setTimeout(() => void loadZones(), 0)
    return () => window.clearTimeout(start)
  }, [loadZones])
  const token = session?.access_token
  const identity = session?.user.id || 'guest'
  const authorization = token ? 'Bearer ' + token : 'Guest ' + guest()
  const epoch = useRef({ value: 0 })
  const refresh = useCallback(async () => {
    const step = ++epoch.current.value
    const headers = { Authorization: authorization }
    try {
      const w = await request<Workspace>('workspace', { headers })
      const b = await request<Building[]>('buildings', { headers })
      if (step === epoch.current.value) {
        setError('')
        setWorkspace(w)
        setBuildings(b)
        setLoadedFor(identity)
      }
    } catch (e) {
      if (step === epoch.current.value) setError(message(e))
    }
  }, [authorization, identity])
  useEffect(() => {
    if (!active || authPending) return
    const counter = epoch.current
    const start = window.setTimeout(() => void refresh(), 0)
    const onFocus = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onFocus)
    const channel = session?.user.id
      ? supabase
          .channel('raincheck-' + identity)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'rc_buildings', filter: 'user_id=eq.' + identity },
            () => void refresh(),
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'rc_workspaces', filter: 'user_id=eq.' + identity },
            () => void refresh(),
          )
          .subscribe()
      : null
    return () => {
      counter.value++
      window.clearTimeout(start)
      document.removeEventListener('visibilitychange', onFocus)
      if (channel) void supabase.removeChannel(channel)
    }
  }, [active, authPending, refresh, identity, session?.user.id])
  async function mutate(
    resource: 'buildings' | 'workspace',
    method: 'PUT' | 'DELETE' | 'POST',
    body: object,
  ) {
    const result = await request<Building>(resource, {
      method,
      headers: { Authorization: authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    await refresh()
    return result
  }
  const building =
    selected.mode === 'building' ? buildings.find((b) => String(b.id) === selected.key) : undefined
  const city = selected.mode === 'city' ? selected.key : ''
  const areas = useMemo(
    () =>
      building
        ? zones.filter((z) => z.id === building.zone_id)
        : zones.filter((z) => !city || z.city === city),
    [building, zones, city],
  )
  const sites = useMemo(
    () =>
      building ? [building] : buildings.filter((b) => !city || areas.some((z) => z.id === b.zone_id)),
    [areas, building, buildings, city],
  )
  function selectBuilding(id: number) {
    setSelected({ mode: 'building', key: String(id) })
  }
  function selectCity(name = '') {
    setSelected({ mode: 'city', key: name })
  }
  const ready = Boolean(workspace && model && loadedFor === identity && !authPending)
  return {
    points,
    zones,
    buildings,
    areas,
    sites,
    building,
    city,
    selectBuilding,
    selectCity,
    workspace: workspace!,
    model: model!,
    engine,
    mutate,
    notify,
    toast,
    geoError,
    error,
    ready,
    loadZones: () => {
      setGeoError('')
      return loadZones()
    },
    refresh: () => {
      setError('')
      return refresh()
    },
  }
}
export type DataStore = ReturnType<typeof useStore>
export function DataProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  return <ScopedStore key={session?.user.id || 'guest'}>{children}</ScopedStore>
}
function ScopedStore({ children }: { children: ReactNode }) {
  const store = useStore()
  return (
    <Context.Provider value={store}>
      {children}
      {store.toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {store.toast}
        </div>
      )}
    </Context.Provider>
  )
}
export function WorkspaceGate({ children }: { children: ReactNode }) {
  const { ready, geoError, error, loadZones, refresh } = useData()
  if (geoError || error)
    return (
      <div className="center-state">
        <AlertCircle size={32} />
        <h2>We couldn’t load your workspace</h2>
        <p>{geoError || error}</p>
        <div className="row">
          <button
            className="btn primary"
            onClick={() => {
              if (geoError) void loadZones()
              if (error) void refresh()
            }}
          >
            <RefreshCw />
            Try again
          </button>
          <Link className="btn secondary" to="/">
            Home
          </Link>
        </div>
      </div>
    )
  return ready ? <>{children}</> : <Loading full text="Opening HydroVision…" />
}
