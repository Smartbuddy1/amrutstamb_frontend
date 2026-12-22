import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { loadDatabase, localApi, needsReconciliation, payments, read, subscribe } from '../services/demo.js'

const DemoContext = createContext(null)
export function DemoProvider({ children }) {
  const data = useSyncExternalStore(subscribe, read, read)
  const [now, setNow] = useState(Date.now)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!localApi) return
    const refresh = () => loadDatabase().then(() => setError('')).catch(() => setError('Cannot connect to the local database. Start the backend and retry.'))
    refresh()
    window.addEventListener('focus', refresh)
    const timer = setInterval(refresh, 10000)
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => {
    const tick = () => {
      const time = Date.now()
      const current = read()
      if (!current) return
      const timeSensitive = current.sessions.some(session => session.status === 'Scheduled') ||
        current.transactions.some(transaction => transaction.status === 'Pending' && transaction.readyAt)
      setNow(previous => timeSensitive || Math.floor(previous / 60000) !== Math.floor(time / 60000) ? time : previous)
      if (needsReconciliation(current, time)) void payments.reconcile(time).catch(() => {})
    }
    tick()
    const timer = setInterval(tick, 500)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [])
  if (!data) return <main className="demo-section" role="status">{error || 'Loading local database…'}</main>
  return <DemoContext.Provider value={{ data, now }}>{children}</DemoContext.Provider>
}
export const useDemo = () => useContext(DemoContext)


