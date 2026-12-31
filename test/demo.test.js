import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { unzipSync, strFromU8 } from 'fflate'
import { clients, configuration, devices, payments, projects, qr, read, settings, storageKey } from '../src/services/demo.js'
import { financialYearBounds, overviewCharts, scopedDashboard } from '../src/services/reports.js'
import { availability, connectionState, dateKey, clientDirectory, deviceFor, effective, projectFor, sessionState } from '../src/services/selectors.js'
import { workbook } from '../src/utils/workbook.js'

const storage = new Map()
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
} })
beforeEach(() => settings.reset())
test('legacy machine holds become inactive once and keep their history', async () => {
  const snapshot = structuredClone(read())
  const [manual, open, closed] = snapshot.devices
  manual.manualMaintenance = true
  snapshot.maintenance = [{ deviceId: open.id, status: 'Open' }, { deviceId: closed.id, status: 'Closed' }]
  storage.set(storageKey, JSON.stringify(snapshot))
  assert.equal(deviceFor(read(), manual.id).status, 'Inactive')
  assert.equal(deviceFor(read(), open.id).status, 'Inactive')
  assert.equal(deviceFor(read(), closed.id).status, 'Active')
  await assert.rejects(devices.update(open.id, { status: 'Maintenance' }), /Unsupported machine status/)
  await devices.update(open.id, { status: 'Active' })
  assert.equal(deviceFor(read(), open.id).status, 'Active')
  assert.deepEqual(read().archivedMaintenance, snapshot.maintenance)
})
const createProject = (name) => projects.save({
  name, client: 'Demo client', location: 'Test site', address: 'Demo Road', city: 'Nashik', district: 'Nashik',
  state: 'Maharashtra', contact: 'Site office', phone: '0000000000', installed: '2025-03-10',
  amount: 10, duration: 2, status: 'Active', description: 'Workflow test',
})
const createDevice = (project, serial) => devices.save({
  name: 'Test Sthambh ' + serial, projectId: project.id, deviceId: 'TEST-' + serial, serial,
  location: 'Test ghat', installed: '2025-03-10', amount: null, duration: null, status: 'Active',
}).then(async device => {
  await devices.heartbeat(device.id)
  return deviceFor(read(), device.id)
})
const attempt = (device, transactionId, outcome = 'Successful', project) => payments.begin({
  kind: project ? 'project' : 'sthambh', token: (project || device).qr.token, deviceId: device.id, attemptId: transactionId, outcome,
})
test('creates distinct QR links, applies overrides and revokes a regenerated token', async () => {
  const a = await createProject('Project A')
  const b = await createProject('Project B')
  const first = await createDevice(a, 'FIRST')
  const second = await createDevice(a, 'SECOND')
  assert.equal(new Set([a.qr.token, b.qr.token, first.qr.token, second.qr.token]).size, 4)
  await configuration.save('amount', a.id, 'Individual Sthambh', [first.id], 25)
  await configuration.save('amount', a.id, 'Project default', [], 20)
  await configuration.save('duration', a.id, 'Entire project', [], 3)
  const data = read()
  const project = projectFor(data, a.id)
  const device = qr.lookup(data, 'sthambh', first.qr.token)
  assert.equal(project.qr.token, a.qr.token)
  assert.equal(effective(device, project, 'amount'), 25)
  assert.equal(effective(qr.lookup(data, 'sthambh', second.qr.token), project, 'amount'), 20)
  assert.equal(device.duration, 3)
  await configuration.save('amount', a.id, 'Selected Sthambhs', [first.id], null)
  assert.equal(effective(qr.lookup(read(), 'sthambh', first.qr.token), project, 'amount'), 20)
  await assert.rejects(configuration.save('amount', a.id, 'Project default', [], -5), /positive amount/)
  await qr.update(true, a.id, 'regenerate')
  assert.equal(qr.lookup(read(), 'project', a.qr.token), undefined)
  assert.equal(JSON.parse(storage.get(storageKey)).projects.find(item => item.id === a.id).amount, 20)
})
test('snapshots price and duration, persists timer and activates each transaction once', async () => {
  const project = await createProject('Checkout')
  const device = await createDevice(project, 'PAY')
  const { transaction } = await attempt(device, 'TEST-PAY', 'Successful', project)
  const duplicate = await attempt(device, 'TEST-PAY', 'Successful', project)
  assert.equal(duplicate.changed, false)
  await assert.rejects(attempt(device, 'TEST-DOUBLE'), /already processing/)
  await configuration.save('amount', project.id, 'Project default', [], 99)
  await configuration.save('duration', project.id, 'Project default', [], 30)
  await payments.reconcile(transaction.readyAt)
  await payments.reconcile(transaction.readyAt + 1500)
  const { sessions, transactions } = read()
  const session = sessions.find(item => item.transactionId === transaction.id)
  assert.equal(sessions.filter(item => item.transactionId === transaction.id).length, 1)
  assert.equal(transactions[0].amount, 10)
  assert.equal(session.duration, 2)
  assert.equal(sessionState(session, transaction.readyAt), 'Waiting for Activation')
  assert.equal(sessionState(session, transaction.readyAt + 1500), 'Activated')
  assert.equal(sessionState(session, transaction.readyAt + 2500), 'Running')
  await payments.reconcile(session.endsAt)
  assert.equal(read().sessions.find(item => item.id === session.id).status, 'Completed')
  const report = scopedDashboard(read(), session.endsAt, { projectId: project.id })
  assert.equal(report.stats.find(([label]) => label === 'Total Revenue (INR)')[1], 10)
  assert.equal(report.stats.find(([label]) => label === 'Completed Shower Sessions')[1], 1)
})
test('uses the saved shower duration for each paid shower', async () => {
  const project = await createProject('Floor cleaning')
  const client = clientDirectory(read()).find(row => row.name === project.client)
  const device = await devices.register({ clientId: client.id, projectId: project.id, deviceId: 'BATH',
    status: 'Active', amount: 5, duration: 30 })
  assert.equal(availability(read(), device), 'Offline')
  await devices.heartbeat(device.id)
  const failed = await attempt(device, 'FAILED', 'Activation Failed')
  await payments.reconcile(failed.transaction.readyAt)
  const { transaction } = await attempt(device, 'BATH-1')
  await payments.reconcile(transaction.readyAt)
  const session = read().sessions[0]
  assert.equal(session.endsAt - session.startsAt, 30000)
})
test('handles failed and cancelled payments, activation failure, disabled QR and inactive machines', async () => {
  const project = await createProject('Outcomes')
  const device = await createDevice(project, 'FAIL')
  for (const outcome of ['Failed', 'Cancelled', 'Activation Failed']) {
    const { transaction } = await attempt(device, 'TEST-' + outcome, outcome)
    await payments.reconcile(transaction.readyAt)
    const session = read().sessions.find(item => item.transactionId === transaction.id)
    assert.equal(session?.status, outcome === 'Activation Failed' ? outcome : undefined)
    assert.equal(read().transactions[0].status, outcome === 'Activation Failed' ? 'Successful' : outcome)
  }
  await qr.update(false, device.id, 'toggle')
  await assert.rejects(attempt(device, 'DISABLED'), /link is unavailable/)
  await qr.update(false, device.id, 'toggle')
  await devices.update(device.id, { status: 'Inactive' })
  assert.equal(availability(read(), deviceFor(read(), device.id)), 'Inactive')
  await assert.rejects(attempt(device, 'INACTIVE'), /Sthambh is currently unavailable/)
  await devices.update(device.id, { status: 'Active' })
  assert.equal(availability(read(), deviceFor(read(), device.id)), 'Available')
})
test('exports native XLSX date and currency amounts and handles formula-like strings as text', () => {
  const bytes = workbook(['Date', 'Amount', 'Label'], [[new Date('2025-01-01T00:00:00Z'), 0, '=1+1 & <demo>']], [['Data', 'Demonstration data']])
  const files = unzipSync(bytes)
  const records = strFromU8(files['xl/worksheets/sheet1.xml'])
  assert.match(records, /<c s="1"><v>45658<\/v><\/c>/)
  assert.match(records, /<c><v>0<\/v><\/c>/)
  assert.match(records, /=1\+1 &amp; &lt;demo&gt;/)
  assert.match(strFromU8(files['xl/worksheets/sheet2.xml']), /Demonstration data/)
})

test('dashboard chart data covers seven calendar days and counts each machine once', () => {
  const now = new Date(2025, 5, 16, 12)
  const data = {
    ...read(),
    transactions: [
      { status: 'Successful', amount: 10, createdAt: new Date(2025, 5, 16, 9).toISOString() },
      { status: 'Success', amount: 60, createdAt: new Date(2025, 5, 16, 9).toISOString() },
      { status: 'Successful', amount: 5, createdAt: new Date(2025, 5, 10, 23).toISOString() },
      { status: 'Successful', amount: 99, createdAt: new Date(2025, 5, 9, 23).toISOString() },
      { status: 'Refunded', amount: 25, createdAt: new Date(2025, 5, 15, 9).toISOString() },
    ],
  }
  const { dailyRevenue, machineStatus } = overviewCharts(data, now)
  assert.equal(dailyRevenue[0].date, '2025-06-10')
  assert.equal(dailyRevenue.at(-1).date, '2025-06-16')
  assert.deepEqual(dailyRevenue.map(row => row.value), [5, 0, 0, 0, 0, 0, 10])
  assert.deepEqual(Object.fromEntries(machineStatus.map(row => [row.name, row.value])),
    { Ready: 6, Inactive: 2 })
  assert.equal(machineStatus.reduce((sum, row) => sum + row.value, 0),
    data.devices.filter(device => device.status !== 'Archived').length)
})

test('client updates preserve project links and unassigned machines can be assigned once', async () => {
  const directory = clientDirectory(read())
  const client = directory[0]
  await clients.save({ ...client, phone: '9000000001', name: 'Renamed demo client', address: 'Municipal Office',
    district: client.city, logo: '/logo_new.png', type: 'Government' }, client.id)
  assert.equal(projectFor(read(), 'PRJ-0001').client, 'Renamed demo client')
  assert.equal(clientDirectory(read()).find(item => item.id === client.id).name, 'Renamed demo client')
  const machine = read().devices.find(row => !row.projectId)
  await devices.assign(machine.id, 'PRJ-0001')
  assert.equal(deviceFor(read(), machine.id).projectId, 'PRJ-0001')
  assert.equal(deviceFor(read(), machine.id).qr.token, machine.qr.token)
  await assert.rejects(devices.assign(machine.id, 'PRJ-0002'), /already assigned/)
})

test('financial year uses April through March', () => {
  assert.deepEqual(financialYearBounds(new Date(2026, 2, 31)), ['2025-04-01', '2026-03-31'])
  assert.deepEqual(financialYearBounds(new Date(2026, 3, 1)), ['2026-04-01', '2027-03-31'])
  assert.deepEqual(financialYearBounds(new Date(2026, 3, 1), 1), ['2025-04-01', '2026-03-31'])
})

test('compact project form uses the selected client and configured defaults', async () => {
  const before = read()
  const client = clientDirectory(before)[0]
  await settings.save({ amount: 17, duration: 2 })
  const values = {
    clientId: client.id, name: 'New project', workOrderNo: 'WO-10', saleOrderNo: 'SO-10', state: 'Maharashtra',
    installed: '2026-11-01', status: 'Active', completedOn: '', description: 'Remarks',
  }
  await assert.rejects(projects.save({ ...values, saleOrderNo: '' }), /required fields/)
  await assert.rejects(projects.save({ ...values, completedOn: '2026-10-31' }), /on or after/)
  const project = await projects.save(values)
  assert.equal(project.client, client.name)
  assert.equal(project.saleOrderNo, 'SO-10')
  assert.equal(project.workOrderNo, 'WO-10')
  assert.equal(project.location, 'Maharashtra')
  assert.equal(project.amount, 17)
  assert.equal(project.duration, 2)
  assert.ok(project.qr.token)
})

test('heartbeat expires and archived projects do not count', () => {
  const data = structuredClone(read())
  const machine = data.devices[0]
  const now = Date.parse(machine.heartbeat)
  assert.equal(connectionState(machine, now + 299999), 'Online')
  assert.equal(connectionState(machine, now + 300000), 'Offline')
  assert.equal(availability(data, machine, now + 300000), 'Offline')
  data.projects[0].status = 'Archived'
  assert.equal(scopedDashboard(data, now, {}).projects.length, data.projects.length - 1)
})

test('IST midnight changes dashboard day and financial year together', () => {
  const before = Date.parse('2026-03-31T18:29:59Z')
  assert.equal(dateKey(before), '2026-03-31')
  assert.equal(dateKey(before + 1000), '2026-04-01')
  assert.equal(financialYearBounds(before + 1000)[0], '2026-04-01')
  const rows = [before, before + 1000].map(createdAt => ({ createdAt, status: 'Successful', amount: 5 }))
  assert.deepEqual(overviewCharts({ transactions: rows, devices: [] }, before + 1000).dailyRevenue.slice(-2)
    .map(row => row.value), [5, 5])
})
