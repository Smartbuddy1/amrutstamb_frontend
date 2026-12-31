import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { connectionState } from '../services/selectors.js'
import { serverNow, loadDatabase, localApi, needsReconciliation, payments, read, subscribe } from '../services/demo.js'

const DemoContext = createContext(null)
export function DemoProvider({ session, children }) {
  const data = useSyncExternalStore(subscribe, read, read)
  const [, setNow] = useState(serverNow)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!localApi) return
    const refresh = () => loadDatabase().then(() => setError('')).catch(failure =>
      setError(failure instanceof TypeError ? 'Cannot reach the API. Retrying automatically.' : failure.message))
    refresh()
    window.addEventListener('focus', refresh)
    const timer = setInterval(refresh, 10000)
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => {
    const tick = () => {
      const time = serverNow()
      const current = read()
      if (!current) return
      const timeSensitive = current.sessions.some(session => session.status === 'Scheduled') ||
        current.transactions.some(transaction => transaction.status === 'Pending' && transaction.readyAt)
      setNow(previous => timeSensitive || Math.floor(previous / 10000) !== Math.floor(time / 10000) ? time : previous)
      if (session.role === 'Super Admin' && needsReconciliation(current, time)) void payments.reconcile(time).catch(() => {})
    }
    tick()
    const timer = setInterval(tick, 500)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [session.role])
  if (!data) return <main className="demo-section" role="status">{error || 'Loading local database…'}</main>
  const time = serverNow()
  const devices = data.devices.map(row => ({ ...row, connection: connectionState(row, time) }))
  return <DemoContext.Provider value={{ data: { ...data, devices }, now: time }}>{children}</DemoContext.Provider>
}
export const useDemo = () => useContext(DemoContext)


