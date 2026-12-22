import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Activity, ChevronRight, FileText, Folder, LayoutDashboard,
  LogOut, Menu, Monitor, Moon, PieChart, Sun, Tag, UserRound, Users, X } from 'lucide-react'
import { useDemo } from '../context/DemoContext.jsx'
import companyLogo from '../assets/logo.png'
import Footer from './Footer.jsx'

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
export default function Layout() {
  const { data } = useDemo()
  const { pathname } = useLocation()
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light')
  const [collapsed, setCollapsed] = useState(false)
  const [mobile, setMobile] = useState(false)
  const actor = data.users.find(row => row.id === data.settings.actorId && row.status === 'Active')
  const operatorName = actor?.name || 'Demo Administrator'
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
          {navigation.map(([name, path, Icon]) => <NavLink key={path} to={path} title={name}
            className={'sidebar-link' + (current[1] === path ? ' active' : '')}>
            <Icon className="sidebar-link-icon" size={18} /><span>{name}</span>
          </NavLink>)}
        </nav>
      </div>
      <div className="sidebar-footer">
        <div className="user-info"><div className="user-avatar">{(actor?.name || 'Demo')[0]}</div><div className="user-details">
          <p className="user-name">{operatorName}</p><p className="user-role">{actor?.role || 'Demo workspace'}</p>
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
          <details className="demo-profile"><summary aria-label="Demo profile">
            <span className="demo-profile-name">{operatorName}</span>
            <span className="demo-profile-avatar"><UserRound size={23} aria-hidden="true" /></span>
          </summary>
            <div><strong>{operatorName}</strong><p>{actor?.role || 'Demo workspace'}</p>
              <Link to="/settings" onClick={event => event.currentTarget.closest('details').open = false}>Profile settings</Link></div></details>
        </div>
      </header>
      <div className="page-content" key={current[1]}>
        {current[1] !== '/dashboard' && <nav aria-label="Breadcrumb" className="demo-breadcrumb">
          <Link to="/dashboard">Dashboard</Link><ChevronRight size={13} />
          {entity ? <Link to={current[1]}>{current[0]}</Link> : <span aria-current="page">{current[0]}</span>}
          {entity && <><ChevronRight size={13} />{parts[2] ? <Link to={'/' + parts[0] + '/' + entity.id}>{entity.name}</Link> : <span aria-current="page">{entity.name}</span>}</>}
          {entity && parts[2] && <><ChevronRight size={13} /><span aria-current="page">{parts[2].replaceAll('-', ' ')}</span></>}
        </nav>}
        <Outlet />
        <Footer company={data.settings.company} />
      </div>
    </main>
  </div>
}

