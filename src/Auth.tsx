import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useAuth } from './contexts/store'
import supabase from './lib/supabase'
import { signInWithGoogle } from './lib/googleAuth'
import { message } from './lib/domain'
import { Logo, Field, ErrorLine } from './ui'

export default function AuthPage({ signup = false }: { signup?: boolean }) {
  const { session } = useAuth()
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false),
    [err, setErr] = useState(''),
    [success, setSuccess] = useState('')
  if (session) return <Navigate to="/app/overview" replace />
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr('')
    setSuccess('')
    try {
      const { data, error } = signup
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw error
      if (!data.session) setSuccess('Check your inbox to confirm your account, then log in.')
    } catch (err) {
      setErr(message(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="auth-page">
      <Link to="/" className="back-home">
        <ArrowLeft size={18} />
        Back to home
      </Link>
      <section className="card auth-card">
        <Logo />
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p>
          {signup
            ? 'Start a private water management workspace.'
            : 'Log in to your HydroVision workspace.'}
        </p>
        <button
          className="btn secondary google"
          onClick={() => {
            setErr('')
            void signInWithGoogle().catch((e) => setErr(message(e)))
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285f4"
              d="M22.6 12.3q0-1-.2-2H12v4.1h6a5.3 5.3 0 0 1-2.3 3.5v2.8h3.6c2.1-2 3.3-4.8 3.3-8.4Z"
            />
            <path
              fill="#34a853"
              d="M12 23c3 0 5.5-1 7.3-2.6l-3.6-2.8a6.6 6.6 0 0 1-10-3.5H2v2.8A11 11 0 0 0 12 23Z"
            />
            <path fill="#fbbc05" d="M5.7 14.1a6 6 0 0 1 0-4.2V7.1H2a11 11 0 0 0 0 9.8Z" />
            <path fill="#ea4335" d="m2 7.1 3.7 2.8a6.6 6.6 0 0 1 10.8-2.8l3.2-3.2A11 11 0 0 0 2 7.1Z" />
          </svg>
          Sign in with Google
        </button>
        <div className="or">or</div>
        <form className="stack" onSubmit={submit}>
          <Field label="Email address">
            <input
              type="email"
              placeholder="you@company.com"
              value={email}
              required
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label="Password" hint={signup ? 'At least 6 characters.' : undefined}>
            <div className="input-icon">
              <input
                type={show ? 'text' : 'password'}
                placeholder="Enter your password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </Field>
          <ErrorLine text={err} />
          {success && <span className="success-text">{success}</span>}
          <button className="btn primary" disabled={busy}>
            {busy ? <LoaderCircle className="spin" /> : signup ? 'Create account' : 'Login'}
            <ArrowRight />
          </button>
        </form>
        <p>
          {signup ? 'Already registered?' : 'New to HydroVision?'}{' '}
          <Link className="text-link" to={signup ? '/login' : '/signup'}>
            {signup ? 'Login' : 'Create an account'}
          </Link>
        </p>
        <Link to="/app/overview" className="text-link">
          Explore the demo instead <ArrowRight size={16} />
        </Link>
      </section>
    </main>
  )
}
