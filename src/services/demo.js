import * as domain from './domain.js'

export { storageKey, stamp, transactions, needsReconciliation } from './domain.js'
export const localApi = import.meta.env?.DEV && import.meta.env.MODE !== 'demo'
let current
let revision = -1
const listeners = new Set()
export const read = () => localApi ? current : domain.read()
export function subscribe(listener) {
  if (!localApi) return domain.subscribe(listener)
  listeners.add(listener)
  return () => listeners.delete(listener)
}
async function request(path, options) {
  const response = await fetch('/api/' + path, options)
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error || 'Local database request failed.')
  if (payload.revision > revision) {
    revision = payload.revision
    current = payload.data
    listeners.forEach(listener => listener())
  }
  return payload.result
}
export const loadDatabase = () => request('state')
function service(name, methods) {
  if (!localApi) return domain[name]
  const api = { ...domain[name] }
  for (const method of methods) {
    api[method] = (...args) => request(name + '/' + method, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args),
    })
  }
  return api
}
export const clients = service('clients', ['save', 'archive'])
export const projects = service('projects', ['save', 'update'])
export const devices = service('devices', ['save', 'register', 'update', 'changePcb', 'assign', 'simulate'])
export const configuration = service('configuration', ['save'])
export const qr = service('qr', ['update', 'scan'])
export const payments = service('payments', ['begin', 'reconcile'])
export const maintenance = service('maintenance', ['save'])
export const notifications = service('notifications', ['mark'])
export const settings = service('settings', ['save', 'reset'])
export const users = service('users', ['save'])
