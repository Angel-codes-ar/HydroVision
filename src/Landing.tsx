import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CloudRain,
  Droplets,
  Gauge,
  Layers,
  Map as MapIcon,
  MapPinned,
  Menu,
  ShieldCheck,
  Sparkles,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Logo, RiskBadge } from './ui'
import { useData, useAuth } from './contexts/store'
import { number, type ZoneRow } from './lib/domain'
import './landing.css'

export function Header() {
  const [menu, setMenu] = useState(false)
  const [platform, setPlatform] = useState(false)
  const { pathname, hash } = useLocation()
  const { session } = useAuth()
  const close = () => {
    setMenu(false)
    setPlatform(false)
  }
  useEffect(() => {
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [])
  return (
    <header className="home-header">
      <div className="container-xl nav-inner">
        <div onClick={close}>
          <Logo />
        </div>
        <nav aria-label="Main navigation" className={menu ? 'show' : ''}>
          <Link onClick={close} to="/" className={pathname === '/' && !hash ? 'active' : ''}>
            Home
          </Link>
          <div
            className="platform-menu"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setPlatform(false)
            }}
          >
            <button aria-expanded={platform} onClick={() => setPlatform(!platform)}>
              Platform <ChevronDown size={15} />
            </button>
            {platform && (
              <div className="product-dropdown popover">
                <Link to="/app/overview" onClick={close}>
                  <Layers />
                  Dashboard overview
                </Link>
                <Link to="/app/water" onClick={close}>
                  <Droplets />
                  Water resources
                </Link>
                <Link to="/app/optimisation" onClick={close}>
                  <ChartNoAxesCombined />
                  Resource optimisation
                </Link>
                <Link to="/app/risk" onClick={close}>
                  <ShieldCheck />
                  Risk prediction
                </Link>
              </div>
            )}
          </div>
          <Link onClick={close} to="/#features" className={hash === '#features' ? 'active' : ''}>
            Features
          </Link>
          <Link onClick={close} to="/map" className={pathname.startsWith('/map') ? 'active' : ''}>
            Live Map
          </Link>
          <Link onClick={close} to="/#about" className={hash === '#about' ? 'active' : ''}>
            About
          </Link>
          {!session && (
            <Link className="mobile-login" to="/login" onClick={close}>
              Login
            </Link>
          )}
        </nav>
        <div className="nav-actions">
          {!session && (
            <Link to="/login" className="login-link">
              Login
            </Link>
          )}
          <Link to={session ? '/app/overview' : '/signup'} className="btn primary">
            {session ? 'Dashboard' : 'Get Started'} <ArrowRight />
          </Link>
          <button
            className="icon-btn nav-toggle"
            aria-label={menu ? 'Close menu' : 'Open menu'}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {menu && <button className="menu-shade" aria-label="Dismiss menu" onClick={close} />}
    </header>
  )
}
function Pin({ zone }: { zone: ZoneRow }) {
  const data = useData()
  const prediction = data.zones.find((z) => z.id === zone.id)?.prediction
  const left = zone.pin_x! < 35
  return (
    <Link
      to={'/map?zone=' + zone.id}
      className={
        'city-pin ' +
        (left ? 'pin-left ' : '') +
        (zone.pin_y! < 34 ? 'low-tip ' : '') +
        (zone.pin_x! > 72 ? 'right-edge' : '')
      }
      style={{ left: `${zone.pin_x}%`, top: `${zone.pin_y}%` }}
      aria-label={`View ${zone.city} on live map`}
    >
      <span className="pin-glide">
        <span className="pin-halo" />
        <svg className="pin-shape" viewBox="0 0 32 41" fill="none" aria-hidden="true">
          <path
            d="M16 39S2 25 2 16a14 14 0 1 1 28 0c0 9-14 23-14 23Z"
            fill="#2064ED"
            stroke="white"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="5.4" fill="white" />
        </svg>
        <span className="pin-label">{zone.city}</span>
      </span>
      <span className="pin-info" role="tooltip">
        <b>{zone.name}</b>
        <small>Simulated indicators</small>
        <span>
          <CloudRain size={15} />
          24 h rain <b>{number(zone.rainfall)} mm</b>
        </span>
        <span>
          <Waves size={15} />
          Drainage <b>{number(zone.drainage)} mm/h</b>
        </span>
        {prediction && (
          <span>
            Model risk <RiskBadge level={prediction.level} />
          </span>
        )}
      </span>
    </Link>
  )
}
function Cloud({ className }: { className: string }) {
  return (
    <div className={'weather-cloud ' + className} aria-hidden="true">
      <div className="shower">
        {Array.from({ length: 13 }, (_, i) => (
          <i
            key={i}
            style={{
              left: i * 8.15 + '%',
              animationDelay: `-${((i * 17) % 13) * 0.16}s`,
              animationDuration: `${0.81 + ((i * 3) % 7) * 0.088}s`,
            }}
          />
        ))}
      </div>
      <img src={className === 'cloud-north' ? '/cloud.webp' : `/${className}.webp`} alt="" />
    </div>
  )
}
function Terrain() {
  const poster = useRef<HTMLImageElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const image = poster.current!,
      element = canvas.current!
    const controller = new AbortController()
    if (!window.WebGL2RenderingContext || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return
    async function mount() {
      try {
        await image.decode()
        if (controller.signal.aborted) return
        const { drawTerrain } = await import('./lib/terrain')
        await drawTerrain(element, image, controller.signal)
      } catch {
        element.parentElement?.classList.remove('has-webgl')
      }
    }
    void mount()
    return () => controller.abort()
  }, [])
  return (
    <div className="terrain">
      <img
        ref={poster}
        src="/india.webp"
        alt="Elevated terrain of India with mountain ranges, river basins and miniature cities"
        fetchPriority="high"
      />
      <div className="river-glints" />
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  )
}
function IndiaScene() {
  const { points, geoError, loadZones } = useData()
  return (
    <div className="scene" aria-label="Interactive terrain map of India">
      <div className="island-shadow" />
      <div className="island">
        <Terrain />
        {points
          .filter((z) => z.pin_x !== null && z.pin_y !== null)
          .map((z) => (
            <Pin key={z.id} zone={z} />
          ))}
      </div>
      <Cloud className="cloud-north" />
      <Cloud className="cloud-east" />
      <Cloud className="cloud-south" />
      {geoError && (
        <button className="retry-zones" onClick={() => void loadZones()}>
          Reload city indicators
        </button>
      )}
    </div>
  )
}
function FeatureLink({
  to,
  icon: Icon,
  title,
  description,
  tone,
}: {
  to: string
  icon: LucideIcon
  title: string
  description: string
  tone: string
}) {
  return (
    <Link to={to} className="feature-link">
      <span className={'tile ' + tone}>
        <Icon />
      </span>
      <span>
        <b>{title}</b>
        <small>{description}</small>
      </span>
    </Link>
  )
}
function ProductCard({
  icon: Icon,
  title,
  to,
  children,
}: {
  icon: LucideIcon
  title: string
  to: string
  children: string
}) {
  return (
    <Link to={to} className="card product-card">
      <div className="row between">
        <span className="tile blue">
          <Icon />
        </span>
        <ArrowUpRight />
      </div>
      <h3>{title}</h3>
      <p>{children}</p>
    </Link>
  )
}
export default function Landing() {
  const { hash, key } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
    else window.scrollTo(0, 0)
  }, [hash, key])
  return (
    <div className="home">
      <Header />
      <main>
        <section className="hero">
          <div className="sky" />
          <div className="container-xl hero-frame">
            <div className="hero-copy">
              <div className="eyebrow">
                <Sparkles size={16} strokeWidth={2.2} /> AI-POWERED ENVIRONMENTAL INTELLIGENCE
              </div>
              <h1>
                Smarter Water.
                <br />
                <span>Safer Cities.</span>
              </h1>
              <p>
                Monitor water resources, predict environmental risks and create a smarter,
                water-resilient future.
              </p>
              <div className="hero-actions">
                <Link to="/app/overview" className="btn primary">
                  Explore Platform <ArrowRight />
                </Link>
                <Link to="/map" className="btn secondary">
                  <MapIcon /> Explore Live Map
                </Link>
              </div>
            </div>
            <IndiaScene />
          </div>
          <div className="container-xl feature-bar">
            <FeatureLink
              icon={Droplets}
              title="Water Monitoring"
              description="Track storage & usage"
              to="/app/water"
              tone="blue"
            />
            <FeatureLink
              icon={ChartNoAxesCombined}
              title="Smart Forecasting"
              description="Anticipate water demand"
              to="/app/optimisation"
              tone="mint"
            />
            <FeatureLink
              icon={ShieldCheck}
              title="Risk Prediction"
              description="Assess waterlogging risks"
              to="/app/risk"
              tone="apricot"
            />
            <FeatureLink
              icon={MapPinned}
              title="Live Geospatial Insights"
              description="Explore interactive maps"
              to="/map"
              tone="violet"
            />
          </div>
        </section>
        <section id="features" className="container-xl home-section">
          <span className="overline">PLATFORM FEATURES</span>
          <h2>From rooftops to city streets</h2>
          <div className="product-cards">
            <ProductCard icon={Building2} title="Understand your buildings" to="/app/buildings">
              Register rooftops, track tank levels and see how much rainfall you could collect.
            </ProductCard>
            <ProductCard icon={Gauge} title="Plan for demand" to="/app/optimisation">
              Use recent consumption to estimate how long your supply will last and set a daily savings
              target.
            </ProductCard>
            <ProductCard icon={MapPinned} title="Prioritise inspections" to="/app/risk">
              Test rainfall and drainage scenarios, compare risk probabilities and identify where to
              inspect first.
            </ProductCard>
          </div>
        </section>
        <section id="about" className="about-section">
          <div className="container-xl">
            <div>
              <span className="overline">ABOUT HYDROVISION</span>
              <h2>
                Better decisions for
                <br /> water-resilient cities.
              </h2>
              <Link to="/app/overview" className="btn primary">
                Try the workspace <ArrowRight />
              </Link>
            </div>
            <div>
              <p>
                HydroVision brings building water records and urban drainage scenarios together. Switch
                between a single property and a city to explore how local decisions affect water
                planning.
              </p>
              <p>
                <Check />
                Your own readings and editable example buildings
              </p>
              <p>
                <Check />
                Live OpenStreetMap basemap with simulated weather
              </p>
              <p>
                <Check />
                Explainable predictions trained on synthetic data
              </p>
              <small>This prototype is for planning and exploration, not emergency alerts.</small>
            </div>
          </div>
        </section>
      </main>
      <footer className="container-xl">
        <Logo />
        <span>Smarter Water. Safer Cities.</span>
        <Link to="/map">
          Live Map <ArrowUpRight size={16} />
        </Link>
      </footer>
    </div>
  )
}
