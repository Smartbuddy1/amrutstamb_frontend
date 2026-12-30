import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Activity, ChevronRight, FileText, Folder, LayoutDashboard, Phone, ShieldCheck,
  LogOut, Menu, Monitor, Moon, PieChart, Sun, Tag, UserRound, Users, X } from 'lucide-react'
import { useDemo } from '../context/DemoContext.jsx'
import companyLogo from '../assets/logo.png'
import Footer from './Footer.jsx'
import { clientDirectory } from '../services/selectors.js'

const navigation = [
  ['Dashboard', '/dashboard', LayoutDashboard], ['User Management', '/users', Users],
  ['Projects', '/projects', Folder], ['Machines', '/machines', Monitor], ['Unassigned', '/unassigned', Tag],
  ['Transactions', '/transactions', FileText], ['Reports', '/reports', Activity], ['Analytics', '/analytics', PieChart],
]
const routeTitles = {
  '/qr/projects': 'Project QR Codes', '/qr/sthambhs': 'Machine QR Codes', '/monitoring': 'Device Monitoring',
  '/configuration/payment': 'Payment Configuration', '/configuration/duration': 'Shower Duration Configuration',
  '/alerts': 'Alerts and Notifications', '/maintenance': 'Maintenance Management', '/activity': 'Activity Logs', '/settings': 'Settings',
}
export default function Layout({ session }) {
  const { data } = useDemo()
  const { pathname } = useLocation()
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light')
  const [collapsed, setCollapsed] = useState(false)
  const [mobile, setMobile] = useState(false)
  const profileRef = useRef(null)
  const actor = data.users.find(row => row.id === data.settings.actorId && row.status === 'Active')
  const clientNavigation = session?.role === 'Client'
  const operatorName = clientNavigation ? session.name : actor?.name || 'Demo Administrator'
  const operatorRole = clientNavigation ? 'Client' : actor?.role || 'Demo workspace'
  const client = clientNavigation ? clientDirectory(data).find(row => row.id === session.clientId) : null
  const visibleNavigation = clientNavigation
    ? navigation.filter(([, path]) => path !== '/users' && path !== '/unassigned')
    : navigation
  const navPath = pathname.replace(/^\/sthambhs(?=\/|$)/, '/machines')
  const current = navigation.find(([, path]) => navPath === path || navPath.startsWith(path + '/')) ||
    [routeTitles[pathname] || 'Amrut Sthambh', pathname]
  const parts = pathname.split('/').filter(Boolean)
  const isEntity = ['projects', 'machines', 'sthambhs'].includes(parts[0]) && parts.length > 1
  const entity = isEntity && (parts[0] === 'projects' ? data.projects : data.devices).find(row => row.id === parts[1])
  const headerTitle = entity?.name || current[0]

  useEffect(() => {
    const sync = () => setTheme(localStorage.getItem('theme') || 'light')
    window.addEventListener('amrut-theme', sync)
    return () => window.removeEventListener('amrut-theme', sync)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])
  useEffect(() => { setMobile(false) }, [pathname])
  useEffect(() => {
    const closeProfile = (event) => {
      if (profileRef.current?.open && !profileRef.current.contains(event.target)) {
        profileRef.current.open = false
      }
    }
    const closeProfileOnEscape = (event) => {
      if (event.key === 'Escape' && profileRef.current?.open) profileRef.current.open = false
    }
    document.addEventListener('pointerdown', closeProfile)
    document.addEventListener('keydown', closeProfileOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeProfile)
      document.removeEventListener('keydown', closeProfileOnEscape)
    }
  }, [])
  useEffect(() => {
    if (!mobile) return
    const close = (event) => { if (event.key === 'Escape') setMobile(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [mobile])
  return <div className={'app-layout demo-layout' + (collapsed ? ' demo-collapsed' : '')}>
    {mobile && <button type="button" className="sidebar-overlay open" onClick={() => setMobile(false)} aria-label="Close navigation" />}
    <aside className={'sidebar' + (mobile ? ' open' : '')} id="management-sidebar">
      <div className="sidebar-header demo-sidebar-header">
        <Link to="/dashboard" aria-label="Amrut Sthambh dashboard"><img src={companyLogo} alt="Aarya Innovtech" /></Link>
        <button type="button" className="demo-icon demo-sidebar-close" aria-label="Close navigation" onClick={() => setMobile(false)}><X size={21} /></button>
      </div>
      <div className="sidebar-nav">
        <div className="sidebar-nav-title">Main menu</div>
        <nav aria-label="Management navigation">
          {visibleNavigation.map(([name, path, Icon]) => <NavLink key={path} to={path} title={name}
            className={'sidebar-link' + (current[1] === path ? ' active' : '')}>
            <Icon className="sidebar-link-icon" size={18} /><span>{name}</span>
          </NavLink>)}
        </nav>
      </div>
      <div className="sidebar-footer">
        <div className="user-info"><div className="user-avatar">{(actor?.name || 'Demo')[0]}</div><div className="user-details">
          <p className="user-name">{operatorName}</p><p className="user-role">{operatorRole}</p>
        </div></div>
        <Link className="logout-btn" to="/login" aria-label="Exit demo dashboard" title="Exit demo dashboard"><LogOut size={18} /></Link>
      </div>
    </aside>
    <main className="main-content">
      <header className="top-header demo-top-header">
        <div className="demo-header-leading">
          <button type="button" className="demo-icon demo-menu-desktop" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-controls="management-sidebar" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}><Menu size={21} /></button>
          <button type="button" className="demo-icon demo-menu-mobile" aria-label="Open navigation"
            aria-controls="management-sidebar" aria-expanded={mobile} onClick={() => setMobile(true)}><Menu size={21} /></button>
          <p className="page-title" title={headerTitle}>{headerTitle}</p>
        </div>
        <div className="demo-header-actions">
          <button type="button" className="demo-icon" title="Switch theme" aria-label={'Switch to ' + (theme === 'light' ? 'dark' : 'light') + ' theme'}
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}</button>
          <details ref={profileRef} className={'demo-profile' + (clientNavigation ? ' demo-client-profile' : '')}><summary aria-label="Demo profile">
            <span className="demo-profile-name">{operatorName}</span>
            <span className="demo-profile-avatar">{clientNavigation && client?.logo
              ? <img src={client.logo} alt="" /> : <UserRound size={23} aria-hidden="true" />}</span>
          </summary>
            <div className="demo-client-profile-panel" style={{ width: 'min(20rem, calc(100vw - 1.5rem))', boxSizing: 'border-box', backgroundColor: '#1e293b', color: '#fff' }}>
              <section className="demo-client-profile-head">
                <span>{clientNavigation && client?.logo ? <img src={client.logo} alt="" /> : <UserRound size={38} aria-hidden="true" />}</span>
                <strong>{operatorName}</strong><b>{clientNavigation ? 'CLIENT' : 'SUPER ADMIN'}</b>
              </section>
              <section className="demo-client-profile-info" style={{ backgroundColor: '#1e293b', color: '#fff' }}><h3>ACCOUNT DETAILS</h3>
                <p><Phone size={20} /><span><strong>{client?.phone || actor?.phone || session.mobile || '—'}</strong><small>User ID / Mobile</small></span></p>
                <p><ShieldCheck size={20} /><span><strong>{clientNavigation ? 'Client Access' : 'Administrator Access'}</strong><small>Security Level</small></span></p>
              </section>
              <button type="button" className="demo-client-logout" onClick={async event => {
                await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
                window.location.assign('/login')
              }}><LogOut size={19} /> Secure Logout</button>
            </div>
          </details>
        </div>
      </header>
      <div className="page-content" key={current[1]}>
        {current[1] !== '/dashboard' && <nav aria-label="Breadcrumb" className="demo-breadcrumb">
          <Link to="/dashboard">Dashboard</Link><ChevronRight size={13} />
          {entity ? <Link to={current[1]}>{current[0]}</Link> : <span aria-current="page">{current[0]}</span>}
          {entity && <><ChevronRight size={13} />{parts[2] ? <Link to={'/' + parts[0] + '/' + entity.id}>{entity.name}</Link> : <span aria-current="page">{entity.name}</span>}</>}
          {entity && parts[2] && <><ChevronRight size={13} /><span aria-current="page">{parts[2].replaceAll('-', ' ')}</span></>}
        </nav>}
        <Outlet context={clientNavigation ? { ...session, clientLogo: client?.logo } : session} />
        <Footer company={data.settings.company} />
      </div>
    </main>
  </div>
}

