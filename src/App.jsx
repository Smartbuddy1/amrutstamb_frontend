import { selectAccount } from './services/demo.js'
﻿import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import Layout from './components/Layout.jsx'
import { DemoProvider } from './context/DemoContext.jsx'
import Configuration from './pages/Configuration.jsx'
import CustomerPayment from './pages/CustomerPayment.jsx'
import Dashboard from './pages/Dashboard.jsx'
import { Analytics, EnterpriseReports } from './pages/Enterprise.jsx'
import Login from './pages/Login.jsx'
import { EntityDetails, Management } from './pages/Management.jsx'
import Monitoring from './pages/Monitoring.jsx'
import Operations from './pages/Operations.jsx'
import QrManagement from './pages/QrManagement.jsx'
import Settings from './pages/Settings.jsx'
import Transactions from './pages/Transactions.jsx'
import UserManagement from './pages/UserManagement.jsx'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

function AuthenticatedApp() {
  const [session, setSession] = useState(null)
  const [status, setStatus] = useState('checking')
  const location = useLocation()
  useEffect(() => {
    let active = true
    fetch('/api/auth/session').then(response => response.json()).then(result => {
      if (active) {
        selectAccount(result.clientId || result.role)
        setSession(result)
        setStatus(result.authenticated ? 'ready' : 'signed-out')
      }
    }).catch(() => { if (active) setStatus('offline') })
    return () => { active = false }
  }, [location.pathname])
  if (status === 'checking') return <main className="login-loading">Checking sign-in…</main>
  if (status !== 'ready') return <Navigate to="/login" replace state={{ reason: status }} />
  if (session.role === 'Client' && !/^\/(dashboard|(?:projects|machines)(?:\/[^/]+){0,2}|transactions|reports|analytics)\/?$/.test(location.pathname)) {
    return <Navigate to="/dashboard" replace />
  }
  return <DemoProvider key={session.clientId || session.role} session={session}><Layout session={session} /></DemoProvider>
}

export default function App() {
  return <BrowserRouter basename={import.meta.env.BASE_URL}>
    <Routes>
      <Route path="login" element={<Login />} />
      <Route path="pay/:kind/:token" element={<CustomerPayment />} />
      <Route path="pay/*" element={<CustomerPayment />} />
      <Route element={<AuthenticatedApp />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="projects" element={<Management isProject />} />
        <Route path="projects/:id/:tab?" element={<EntityDetails key="project" isProject />} />
        <Route path="sthambhs" element={<Management isProject={false} />} />
        <Route path="sthambhs/:id/:tab?" element={<EntityDetails key="device" isProject={false} />} />
        <Route path="machines" element={<Management isProject={false} />} />
        <Route path="machines/:id/:tab?" element={<EntityDetails key="machine" isProject={false} />} />
        <Route path="unassigned" element={<Management unassigned />} />
        <Route path="qr" element={<Navigate to="/qr/projects" replace />} />
        <Route path="qr/:tab" element={<QrManagement />} />
        <Route path="monitoring" element={<Monitoring />} />
        <Route path="configuration/:kind" element={<Configuration />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="reports" element={<EnterpriseReports />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="alerts" element={<Operations mode="alerts" />} />
        <Route path="users" element={<UserManagement />} />
        <Route path="activity" element={<Operations mode="activity" />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes> 
    <Toaster position="top-right" toastOptions={{ duration: 3000, style: {
      background: 'var(--demo-panel)', color: 'var(--text-primary)', border: '1px solid var(--demo-line)',
    } }} />
  </BrowserRouter>
}
