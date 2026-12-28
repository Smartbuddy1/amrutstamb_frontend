import { useState } from 'react'
import { Eye, EyeOff, LockKeyhole, Moon, Sun, Smartphone, ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import logo from '../assets/logo.png'

export default function Login() {
  const navigate = useNavigate()
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, password }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || `Login request failed (${response.status}).`)
      navigate('/dashboard', { replace: true })
    } catch (failure) {
      setError(failure.message === 'Failed to fetch' ? 'Backend is not running. Start it and try again.' : failure.message)
    } finally {
      setBusy(false)
    }
  }

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    document.documentElement.dataset.theme = next
    localStorage.setItem('theme', next)
  }

  return <main className="demo-login login-screen">
    <button className="login-theme" type="button" onClick={toggleTheme} aria-label="Change theme">
      {theme === 'light' ? <Moon /> : <Sun />}
    </button>
    <section className="login-card">
      <img className="login-logo" src={logo} alt="Aarya Innovtech Pvt. Ltd." />
      <h1>Welcome</h1>
      <p className="login-subtitle">Please enter your credentials to access your portal</p>
      <form onSubmit={submit}>
        <label htmlFor="admin-mobile">Mobile Number</label>
        <div className="login-input-wrap"><Smartphone aria-hidden="true" />
          <input id="admin-mobile" type="tel" inputMode="numeric" autoComplete="username" maxLength={10}
            placeholder="Registered mobile" value={mobile} onChange={event => setMobile(event.target.value.replace(/\D/g, ''))} required />
        </div>
        <label htmlFor="admin-password">Password</label>
        <div className="login-input-wrap"><LockKeyhole aria-hidden="true" />
          <input id="admin-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
            placeholder="Password" value={password} onChange={event => setPassword(event.target.value)} required />
          <button type="button" className="login-reveal" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
            {showPassword ? <EyeOff /> : <Eye />}
          </button>
        </div>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="login-submit" disabled={busy}>{busy ? 'Signing in…' : <>Login to Continue <ArrowRight size={20} /></>}</button>
      </form>
      <footer className="login-footer">Aarya Innovtech Pvt. Ltd.</footer>
    </section>
  </main>
}
