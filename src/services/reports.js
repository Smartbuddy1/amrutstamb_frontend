import { availability, dateKey, deviceFor, matches, paid, projectFor, revenue, sessionState } from './selectors.js'

export function sessionRows(data, now) {
  return data.sessions.map(row => ({
    ...row, createdAt: data.transactions.find(item => item.id === row.transactionId)?.createdAt,
    state: sessionState(row, now),
    start: sessionState(row, now) === 'Activation Failed' ? null : row.startsAt,
    end: sessionState(row, now) === 'Completed' ? row.endsAt : null,
  }))
}
export function scopedDashboard(data, now, filters) {
  const devices = data.devices.filter(row => (!filters.projectId || row.projectId === filters.projectId) &&
    (!filters.deviceId || row.id === filters.deviceId) && (!filters.location ||
      row.location === filters.location || projectFor(data, row.projectId)?.location === filters.location))
  const ids = new Set(devices.map(row => row.id))
  const projects = data.projects.filter(row => (!filters.projectId || row.id === filters.projectId) &&
    (!filters.deviceId || deviceFor(data, filters.deviceId)?.projectId === row.id) &&
    (!filters.location || row.location === filters.location || devices.some(device => device.projectId === row.id)))
  const projectIds = new Set(projects.map(row => row.id))
  const scoped = (row) => matches(row, filters) && (row.deviceId ? ids.has(row.deviceId) : projectIds.has(row.projectId))
  const transactions = data.transactions.filter(scoped)
  const sessions = sessionRows(data, now).filter(scoped)
  const scans = data.scans.filter(scoped)
  const alerts = data.alerts.filter(scoped)
  const today = transactions.filter(row => dateKey(row.createdAt) === dateKey(now))
  const counts = (rows, status) => rows.filter(row => row.status === status).length
  const moneyLabel = ' (' + data.settings.currency + ')'
  const stats = [
    ['Total Projects', projects.length], ['Active Projects', counts(projects, 'Active')], ['Inactive Projects', counts(projects, 'Inactive')],
    ['Total Amrut Sthambhs', devices.length], ['Active Amrut Sthambhs', counts(devices, 'Active')],
    ['Online Devices', devices.filter(row => row.connection === 'Online').length], ['Offline Devices', devices.filter(row => row.connection === 'Offline').length],
    ['Total Transactions', transactions.length], ["Today's Transactions", today.length], ['Successful Transactions', paid(transactions).length],
    ['Failed Transactions', counts(transactions, 'Failed')], ['Pending Transactions', counts(transactions, 'Pending')],
    ['Total Revenue' + moneyLabel, revenue(transactions)], ["Today's Revenue" + moneyLabel, revenue(today)],
    ['Total Paid Usage Count', paid(transactions).length], ["Today's Paid Usage Count", paid(today).length],
    ['Completed Shower Sessions', sessions.filter(row => row.state === 'Completed').length],
    ['Currently Running Showers', devices.filter(row => data.sessions.some(session => session.deviceId === row.id &&
      ['Running', 'Activated'].includes(sessionState(session, now)))).length],
    ['Devices Under Maintenance', devices.filter(row => availability(data, row, now) === 'Maintenance').length],
    ['Total Project QR Codes', projects.length], ['Total Sthambh QR Codes', devices.length],
    ['Total QR Scans', scans.length], ['Total Payment Attempts', transactions.length],
  ]
  return { projects, devices, sessions, transactions, stats, scans, alerts }
}
export function group(rows, key) {
  const groups = new Map()
  for (const row of rows) {
    const label = key(row)
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label).push(row)
  }
  return [...groups].map(([label, items]) => ({ label, items }))
}
export const weekKey = (value) => {
  const day = new Date(value)
  day.setDate(day.getDate() - (day.getDay() + 6) % 7)
  return dateKey(day)
}
export function series(rows, key, metric = (items) => items.length) {
  return group(rows, key).map(({ label, items }) => ({ name: label, value: metric(items) })).sort((a, b) => a.name.localeCompare(b.name))
}

export function overviewCharts(data, now) {
  const days = new Map()
  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(now)
    date.setDate(date.getDate() - offset)
    days.set(dateKey(date), { upi: 0, coin: 0 })
  }
  for (const row of paid(data.transactions)) {
    const day = days.get(dateKey(row.createdAt))
    if (!day) continue
    if (row.paymentMode === 'Coin Acceptor') day.coin += row.amount || 0
    else day.upi += row.amount || 0
  }
  const statusCounts = { Active: 0, Inactive: 0, Maintenance: 0 }
  for (const device of data.devices.filter(item => item.status !== 'Archived')) {
    const state = availability(data, device, now)
    const status = state === 'Maintenance' ? 'Maintenance' : state === 'Inactive' ? 'Inactive' : 'Active'
    statusCounts[status]++
  }
  return {
    dailyRevenue: [...days].map(([date, amounts]) => ({ date, value: amounts.upi + amounts.coin })),
    machineStatus: Object.entries(statusCounts).map(([name, value]) => ({ name, value })),
  }
}

export function financialYearBounds(value, yearsBack = 0) {
  const date = new Date(value)
  const year = date.getFullYear() - (date.getMonth() < 3 ? 1 : 0) - yearsBack
  return [year + '-04-01', (year + 1) + '-03-31']
}
