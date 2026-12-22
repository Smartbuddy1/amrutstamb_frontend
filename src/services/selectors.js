export const projectFor = (data, id) => data.projects.find(item => item.id === id)
export const deviceFor = (data, id) => data.devices.find(item => item.id === id)
export function canLinkPcb(data, device) {
  const project = projectFor(data, device?.projectId)
  return !!project && project.status !== 'Archived' && device.status !== 'Archived' && !device.pcbId
}
export const clientKey = (name) => name?.trim().toLowerCase() || ''
export function clientDirectory(data) {
  const clients = new Map((data.clients || []).map(client => [clientKey(client.name), client]))
  for (const project of data.projects) {
    const key = clientKey(project.client)
    if (!key || clients.has(key)) continue
    clients.set(key, { id: 'client-' + project.id, name: project.client, phone: project.phone, city: project.city,
      state: project.state, email: '', type: 'Organization', status: 'Active' })
  }
  return [...clients.values()]
}
export const nameOf = (item) => item?.name || '—'
export const effective = (device, project, key) => device?.[key] ?? project?.[key]
export const paid = (rows) => rows.filter(row => row.status === 'Successful')
export const revenue = (rows) => Math.round(paid(rows).reduce((sum, row) => sum + row.amount, 0) * 100) / 100
export const openMaintenance = (data, id) => data.maintenance.some(row => row.deviceId === id && !['Resolved', 'Closed'].includes(row.status))
export const dateKey = (value) => {
  const date = new Date(value)
  if (Number.isNaN(+date)) return ''
  const offset = date.getTimezoneOffset()
  return new Date(+date - offset * 60000).toISOString().slice(0, 10)
}
export const dateText = (value, locale = 'en-IN') => value ? new Date(value).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }) : '—'
export const durationText = (value) => value == null ? '—' : value + ' s'
export const money = (value, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value || 0)
export const remaining = (session, now = Date.now()) => Math.max(0, Math.ceil((session.endsAt - Math.max(now, session.startsAt)) / 1000))
export function sessionState(session, now = Date.now()) {
  if (!session) return 'Not activated'
  if (session.status === 'Activation Failed') return session.status
  if (session.status === 'Completed' || session.endsAt <= now) return 'Completed'
  if (now < session.startsAt) return 'Waiting for Activation'
  if (now < session.startsAt + 1000) return 'Activated'
  return 'Running'
}
export const activeSession = (data, id, now) => data.sessions.find(session => session.deviceId === id &&
  ['Waiting for Activation', 'Activated', 'Running'].includes(sessionState(session, now)))

export function availability(data, device, now = Date.now()) {
  if (!device) return 'Unavailable'
  if (device.status !== 'Active' || projectFor(data, device.projectId)?.status !== 'Active') return 'Inactive'
  if (device.manualMaintenance || openMaintenance(data, device.id)) return 'Maintenance'
  if (device.connection !== 'Online') return 'Offline'
  if (activeSession(data, device.id, now)) return 'Busy'
  if (!device.paymentEnabled) return 'Payment Disabled'
  return 'Available'
}
export function dateBounds(period, from, to, now = new Date()) {
  const date = new Date(now)
  const today = dateKey(date)
  switch (period) {
    case 'Today': return [today, today]
    case 'Yesterday':
      date.setDate(date.getDate() - 1)
      return [dateKey(date), dateKey(date)]
    case 'This Week':
      date.setDate(date.getDate() - (date.getDay() + 6) % 7)
      return [dateKey(date), today]
    case 'This Month': return [today.slice(0, 7) + '-01', today]
    case 'This Year': return [today.slice(0, 4) + '-01-01', today]
    case 'Custom Date Range': return [from, to]
    default: return ['', '']
  }
}
export function inDate(value, filters) {
  const [from, to] = dateBounds(filters.period, filters.from, filters.to)
  const day = dateKey(value)
  return (!from || day >= from) && (!to || day <= to)
}
export function matches(record, filters) {
  return (!filters.projectId || record.projectId === filters.projectId) &&
    (!filters.deviceId || record.deviceId === filters.deviceId) &&
    (!filters.qrType || record.qrType === filters.qrType) &&
    (!filters.status || record.status === filters.status) && inDate(record.createdAt, filters)
}
