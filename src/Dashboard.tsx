import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bell,
  Building2,
  ChartNoAxesCombined,
  ChevronDown,
  CircleUserRound,
  Droplets,
  FileChartColumn,
  FlaskConical,
  LayoutGrid,
  LogIn,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useAuth, useData, useActions } from './contexts/store'
import supabase from './lib/supabase'
import { message, number, remaining } from './lib/domain'
import { Loading, Logo, RiskBadge } from './ui'
import Buildings, { ActionProvider } from './Buildings'
import Overview from './Overview'
import Water, { Optimisation } from './Water'
import Risk from './Risk'
import Reports from './Reports'
import Settings from './Settings'
import './dashboard.css'

const LiveMap = lazy(() => import('./Map'))
const pages = {
  overview: { label: 'Overview', icon: LayoutGrid },
  water: { label: 'Water Resources', icon: Droplets },
  optimisation: { label: 'Resource Optimisation', icon: ChartNoAxesCombined },
  risk: { label: 'Risk Prediction', icon: ShieldCheck },
  map: { label: 'Live Map', icon: MapIcon },
  buildings: { label: 'Buildings', icon: Building2 },
  reports: { label: 'Reports', icon: FileChartColumn },
  settings: { label: 'Settings', icon: Settings2 },
}
function Topbar({ title, openMenu }: { title: string; openMenu: () => void }) {
  const { session } = useAuth()
  const data = useData()
  const { buildings, zones, workspace, selectBuilding, selectCity } = data
  const [panel, setPanel] = useState(''),
    [query, setQuery] = useState('')
  const nav = useNavigate()
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setPanel('')
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel('')
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setPanel('search')
      }
    }
    window.addEventListener('pointerdown', away)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', away)
      window.removeEventListener('keydown', key)
    }
  }, [])
  const shortages = buildings.filter((b) => remaining(b) < workspace.target_days),
    priorities = zones.filter((z) => z.prediction.level === 'high')
  const matches = (v: string) => v.toLowerCase().includes(query.toLowerCase().trim())
  const pageResults = Object.entries(pages).filter(([, v]) => matches(v.label))
  const bs = buildings.filter((b) => matches(b.name + ' ' + b.location)),
    zs = zones.filter((z) => matches(z.name + ' ' + z.city))
  const toggle = (key: string) => setPanel(key === panel ? '' : key)
  return (
    <header className="dash-header" ref={ref}>
      <button className="icon-btn mobile-toggle" aria-label="Open navigation" onClick={openMenu}>
        <Menu />
      </button>
      <h1>{title}</h1>
      <div className="head-controls">
        <button className="search-open" aria-label="Search workspace" onClick={() => toggle('search')}>
          <Search />
          <span>Search workspace</span>
          <kbd>⌘ K</kbd>
        </button>
        <button
          className="icon-btn notifications"
          aria-label="Notifications"
          onClick={() => toggle('alerts')}
        >
          <Bell />
          {shortages.length + priorities.length > 0 && <i />}
        </button>
        <button className="profile" aria-label="Profile" onClick={() => toggle('profile')}>
          <span>{session?.user.email?.[0]?.toUpperCase() || <CircleUserRound />}</span>
          <ChevronDown size={15} />
        </button>
      </div>
      {panel === 'profile' && (
        <div className="popover profile-pop">
          <strong>{workspace.name}</strong>
          <small>{session?.user.email || 'Demo · saved on this browser'}</small>
          <Link to="/app/settings">
            <Settings2 />
            Settings
          </Link>
          {session ? (
            <button
              onClick={async () => {
                try {
                  const { error } = await supabase.auth.signOut()
                  if (error) throw error
                  nav('/')
                } catch (e) {
                  data.notify(message(e))
                }
              }}
            >
              <LogOut />
              Sign out
            </button>
          ) : (
            <Link to="/login">
              <LogIn />
              Login
            </Link>
          )}
        </div>
      )}
      {panel === 'alerts' && (
        <div className="popover results-pop">
          <h3>Inspection & supply priorities</h3>
          <small>Calculated from your records and simulated zones. Not live alerts.</small>
          {shortages.map((b) => (
            <button
              key={b.id}
              onClick={() => {
                selectBuilding(b.id)
                nav('/app/optimisation')
              }}
            >
              <Droplets />
              <span>
                {b.name}
                <small>{number(remaining(b))} days of supply remaining</small>
              </span>
            </button>
          ))}
          {priorities.map((z) => (
            <button
              key={z.id}
              onClick={() => {
                selectCity()
                nav('/app/map?zone=' + z.id)
              }}
            >
              <MapPin />
              <span>
                {z.name}, {z.city}
                <small>High model risk · inspect drainage</small>
              </span>
            </button>
          ))}
          {shortages.length + priorities.length === 0 && <p>No priority items.</p>}
        </div>
      )}
      {panel === 'search' && (
        <div className="popover results-pop search-pop">
          <div className="search-line">
            <Search />
            <input
              autoFocus
              placeholder="Find a page, building or monitoring zone"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter')
                  ref.current?.querySelector<HTMLButtonElement>('.search-pop .result')?.click()
              }}
            />
            <button className="icon-btn" aria-label="Close search" onClick={() => setPanel('')}>
              <X />
            </button>
          </div>
          {bs.length > 0 && <span className="overline">Buildings</span>}
          {bs.map((b) => (
            <button
              className="result"
              key={b.id}
              onClick={() => {
                selectBuilding(b.id)
                nav('/app/overview')
              }}
            >
              <Building2 />
              {b.name}
            </button>
          ))}
          {zs.length > 0 && <span className="overline">Zones</span>}
          {zs.map((z) => (
            <button
              className="result"
              key={z.id}
              onClick={() => {
                selectCity()
                nav('/app/map?zone=' + z.id)
              }}
            >
              <MapPin />
              {z.name}, {z.city}
              <RiskBadge level={z.prediction.level} />
            </button>
          ))}
          {pageResults.length > 0 && <span className="overline">Pages</span>}
          {pageResults.map(([key, { label, icon: Icon }]) => (
            <button className="result" key={key} onClick={() => nav('/app/' + key)}>
              <Icon />
              {label}
            </button>
          ))}
          {!pageResults.length && !bs.length && !zs.length && (
            <p>No matching pages, buildings or zones.</p>
          )}
        </div>
      )}
    </header>
  )
}
function Scope({ page }: { page: string }) {
  const { building, buildings, sites, zones, city, selectCity, selectBuilding } = useData()
  const { open } = useActions()
  const cities = [...new Set(zones.map((z) => z.city))].sort()
  return (
    <div className="view-controls">
      <div className="segmented">
        <button
          aria-pressed={!!building}
          className={building ? 'chosen' : ''}
          onClick={() =>
            buildings.length ? selectBuilding(sites[0]?.id || buildings[0].id) : open('add')
          }
        >
          <Building2 />
          Building
        </button>
        <button
          aria-pressed={!building}
          className={!building ? 'chosen' : ''}
          onClick={() =>
            selectCity(building ? zones.find((z) => z.id === building.zone_id)?.city : city)
          }
        >
          <MapIcon />
          City
        </button>
      </div>
      <select
        aria-label={building ? 'Selected building' : 'Selected city'}
        value={building?.id ?? city}
        onChange={(e) => (building ? selectBuilding(+e.target.value) : selectCity(e.target.value))}
      >
        {building ? (
          buildings.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))
        ) : (
          <>
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </>
        )}
      </select>
      <span
        className="scenario-indicator"
        title="Weather and waterlogging history are simulated. Building records may include editable examples."
      >
        <FlaskConical />
        Simulated zones
      </span>
      {(page === 'overview' || page === 'buildings') && (
        <button className="btn primary compact" onClick={() => open('add')}>
          <Plus />
          Add building
        </button>
      )}
    </div>
  )
}
function Shell() {
  const [menu, setMenu] = useState(false)
  const { workspace, buildings } = useData()
  const { pathname, search, key } = useLocation()
  const page = pathname.split('/')[2] as keyof typeof pages
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname, search])
  return (
    <div className={'dashboard ' + (page === 'map' ? 'map-page' : '')}>
      {menu && (
        <button className="drawer-shade" aria-label="Close navigation" onClick={() => setMenu(false)} />
      )}
      <aside className={'sidebar ' + (menu ? 'open' : '')}>
        <div className="sidebar-logo">
          <Logo />
          <button className="icon-btn mobile-toggle" aria-label="Close" onClick={() => setMenu(false)}>
            <X />
          </button>
        </div>
        <nav>
          {Object.entries(pages).map(([key, { label, icon: Icon }]) => (
            <NavLink key={key} to={'/app/' + key} onClick={() => setMenu(false)}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
        <Link className="workspace-link" to="/app/settings" onClick={() => setMenu(false)}>
          <span className="tile mint">
            <Building2 />
          </span>
          <span>
            <b>{workspace.name}</b>
            <small>
              {buildings.length} building{buildings.length === 1 ? '' : 's'}
            </small>
          </span>
          <ArrowRight size={16} />
        </Link>
      </aside>
      <div className="dash-main">
        <Topbar key={key} title={pages[page]?.label || 'Overview'} openMenu={() => setMenu(true)} />
        <main className="dash-body">
          {page !== 'settings' && <Scope page={page} />}
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="overview" element={<Overview />} />
              <Route path="water" element={<Water />} />
              <Route path="optimisation" element={<Optimisation />} />
              <Route path="risk" element={<Risk />} />
              <Route path="buildings" element={<Buildings />} />
              <Route path="reports" element={<Reports />} />
              <Route path="settings" element={<Settings />} />
              <Route path="map" element={<LiveMap />} />
              <Route path="*" element={<Navigate to="/app/overview" replace />} />
            </Routes>
          </Suspense>
          {page !== 'map' && page !== 'settings' && (
            <p className="data-footnote">
              {buildings.some((b) => b.sample) ? 'Includes example building records. ' : ''}Weather and
              waterlogging history are simulated. Risk predictions are for exploration, not live safety
              alerts.
            </p>
          )}
        </main>
      </div>
    </div>
  )
}
export default function Dashboard() {
  return (
    <ActionProvider>
      <Shell />
    </ActionProvider>
  )
}
