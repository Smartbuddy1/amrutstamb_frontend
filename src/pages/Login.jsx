import { Link } from 'react-router-dom'
import logo from '../assets/logo.png'

export default function Login() {
  return <main className="auth-split-container demo-login">
    <section className="auth-card customer-card demo-stack">
      <img className="demo-setting-logo" src={logo} alt="Aarya Innovtech" />
      <div><h1>Amrut Sthambh</h1><p>Explore the shower management portal in Demo Mode.</p></div>
      <Link className="btn demo-button demo-primary" to="/dashboard">Enter demo dashboard</Link>
    </section>
  </main>
}
