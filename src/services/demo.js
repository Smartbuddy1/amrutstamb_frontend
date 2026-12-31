import * as domain from './domain.js'

export { storageKey, stamp, transactions, needsReconciliation } from './domain.js'
export const localApi = typeof window !== 'undefined'
let account
let clockOffset
export const serverNow = () => clockOffset == null ? Date.now() : Math.floor(clockOffset + performance.now())
export function selectAccount(next) {
  if (account === next) return
  account = next
  current = undefined
  revision = -1
  clockOffset = undefined
  listeners.forEach(listener => listener())
}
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
  const expected = account
  const response = await fetch('/api/' + path, {
    ...options, headers: { ...options?.headers, 'X-Workspace-Account': expected },
  })
  const payload = await response.json().catch(() => null)
  if (expected !== account) throw new Error('Account changed.')
  if (response.ok && (!payload?.account || !Number.isFinite(payload.serverTime) ||
    !Number.isInteger(payload.revision) || !payload.data)) {
    throw new Error('The API is outdated or misconfigured. Restart the updated backend and check the /api proxy.')
  }
  if (response.status === 401 || (response.ok && payload.account !== expected)) {
    selectAccount(null)
    window.location.reload()
    throw new Error('Session changed.')
  }
  if (!response.ok) throw new Error(payload?.error || 'API request failed (HTTP ' + response.status + ').')
  if (payload.revision >= revision) clockOffset = payload.serverTime - performance.now()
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
export const notifications = service('notifications', ['mark'])
export const settings = service('settings', ['save', 'reset'])
export const users = service('users', ['save'])
