import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { needsReconciliation, payments, read, subscribe } from '../services/demo.js'

const DemoContext = createContext(null)
export function DemoProvider({ children }) {
  const data = useSyncExternalStore(subscribe, read, read)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = () => {
      const time = Date.now()
      const current = read()
      const timeSensitive = current.sessions.some(session => session.status === 'Scheduled') ||
        current.transactions.some(transaction => transaction.status === 'Pending' && transaction.readyAt)
      setNow(previous => timeSensitive || Math.floor(previous / 60000) !== Math.floor(time / 60000) ? time : previous)
      if (needsReconciliation(current, time)) void payments.reconcile(time)
    }
    tick()
    const timer = setInterval(tick, 500)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [])
  return <DemoContext.Provider value={{ data, now }}>{children}</DemoContext.Provider>
}
export const useDemo = () => useContext(DemoContext)


