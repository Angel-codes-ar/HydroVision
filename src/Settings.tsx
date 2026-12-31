import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, LogOut, UserRound } from 'lucide-react'
import { useData, useAuth } from './contexts/store'
import { message, roofs, title } from './lib/domain'
import supabase from './lib/supabase'
import { ErrorLine, Field, Notice } from './ui'

export default function Settings() {
  const { workspace, notify, mutate } = useData()
  const { session } = useAuth()
  const [name, setName] = useState(workspace.name),
    [days, setDays] = useState(String(workspace.target_days)),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  const navigate = useNavigate()
  async function save(e: FormEvent) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      await mutate('workspace', 'PUT', { name, target_days: +days })
      notify('Settings saved')
    } catch (e) {
      setErr(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="grid-even settings">
      <div className="view-stack">
        <form className="card panel stack" onSubmit={save}>
          <h2>Workspace settings</h2>
          <Field label="Workspace name">
            <input required maxLength={50} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field
            label="Supply reserve target (days)"
            hint="3 to 30 days. Warning below the target, critical below half."
          >
            <input
              type="number"
              required
              min={3}
              max={30}
              step={1}
              value={days}
              onChange={(e) => setDays(e.target.value)}
            />
          </Field>
          <ErrorLine text={err} />
          <button className="btn primary compact self-start" disabled={busy}>
            <Check />
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </form>
        <div className="card panel stack">
          <h2>Account</h2>
          <div className="row">
            <span className="tile blue">
              <UserRound />
            </span>
            <b>{session?.user.email || 'Demo access'}</b>
          </div>
          {session ? (
            <button
              className="btn secondary compact self-start"
              onClick={async () => {
                const { error } = await supabase.auth.signOut()
                if (error) notify(error.message)
                else navigate('/')
              }}
            >
              <LogOut />
              Sign out
            </button>
          ) : (
            <>
              <p>
                Your demo is connected to this browser. An account opens a separate private workspace.
                Demo changes are not transferred.
              </p>
              <div className="row">
                <Link className="btn primary compact" to="/signup">
                  Create account
                </Link>
                <Link className="text-link" to="/login">
                  Login
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="view-stack">
        <div className="card panel stack">
          <h2>Collection assumptions</h2>
          <p>
            Rain (mm) × roof area (m²) × runoff coefficient gives potential litres. Usable collection
            cannot exceed free tank capacity.
          </p>
          <div className="details">
            {Object.entries(roofs).map(([key, v]) => (
              <div key={key}>
                <span>{title(key)}</span>
                <b>{v.toFixed(2)}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="card panel stack">
          <h2>Data sources</h2>
          <p>
            OpenStreetMap supplies the live basemap. Weather, historical waterlogging frequency and zone
            characteristics are simulated examples, not sensor readings. Registered building data is
            provided by the workspace.
          </p>
          <Notice>
            The Random Forest is trained on synthetic scenarios. Do not rely on its outputs for emergency
            decisions.
          </Notice>
          <Link className="text-link" to="/app/risk?tab=model">
            Model evaluation <ArrowRight />
          </Link>
        </div>
      </div>
    </div>
  )
}
