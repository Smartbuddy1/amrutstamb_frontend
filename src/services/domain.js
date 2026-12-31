import { seed, id, newQr, projectNumbers, sthambhNumbers } from '../mock/seed.js'
import { availability, connectionState, canLinkPcb, clientDirectory, clientKey, deviceFor, effective, projectFor, sessionState } from './selectors.js'

export const storageKey = 'amrut-sthambh-demo-v1'
export const stamp = () => new Date().toISOString()
const fallback = seed()
let snapshot = fallback
let lastRaw
let memoryOnly = false
let database
export function useDatabase(adapter) { database = adapter }
const subscribers = new Set()
const publish = () => subscribers.forEach(listener => listener())

// Preserve old holds as inactive machines until an administrator reactivates them.
export function normalizeMachineState(data) {
  const held = new Set((data.maintenance || [])
    .filter(row => !['Closed', 'Resolved'].includes(row.status)).map(row => row.deviceId))
  for (const device of data.devices) {
    if (device.status !== 'Archived' && (device.manualMaintenance || device.status === 'Maintenance' || held.has(device.id))) {
      device.status = 'Inactive'
    }
    delete device.manualMaintenance
  }
  if (data.maintenance) {
    data.archivedMaintenance = data.maintenance
    delete data.maintenance
  }
  return data
}
export function read() {
  if (database) return database.read()
  if (memoryOnly) return snapshot
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw !== lastRaw) {
      const parsed = raw ? JSON.parse(raw) : fallback
      snapshot = parsed.version === 1 ? normalizeMachineState(parsed) : fallback
      lastRaw = raw
    }
  } catch { /* Use the in-memory snapshot if browser storage is unavailable. */ }
  return snapshot
}
const write = (data) => {
  if (database) return database.write(data)
  snapshot = data
  try {
    lastRaw = JSON.stringify(data)
    localStorage.setItem(storageKey, lastRaw)
  } catch { memoryOnly = true }
  publish()
}
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) publish()
})
export function subscribe(listener) {
  subscribers.add(listener)
  return () => subscribers.delete(listener)
}
function mutate(callback) {
  const run = () => {
    const original = read()
    const next = structuredClone(original)
    const result = callback(next, original)
    if (result?.changed !== false) write(next)
    return result
  }
  return typeof window !== 'undefined' && globalThis.navigator?.locks ? navigator.locks.request(storageKey, run) : Promise.resolve().then(run)
}
const fail = (message) => { throw new Error(message) }
const requireText = (value) => { if (!value?.trim()) fail('Complete all required fields.') }
function validateValue(key, value) {
  const valid = typeof value === 'number' && Number.isFinite(value) && (key === 'amount'
    ? value > 0 && value <= 100000 && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001
    : Number.isInteger(value) && value >= 1 && value <= 86400)
  if (!valid) fail(key === 'amount' ? 'Enter a positive amount with up to two decimal places.' : 'Enter a duration from 1 to 86,400 seconds.')
}
function log(data, type, details = {}) {
  const actor = data.users.find(user => user.id === data.settings.actorId)?.name || 'Demo Administrator'
  data.activity.unshift({ id: id('LOG'), createdAt: stamp(), actor, type, description: type, ...details })
}
function alert(data, type, entity, severity = 'Info') {
  data.alerts.unshift({ id: id('ALT'), type, severity, projectId: entity.projectId, deviceId: entity.deviceId,
    message: type + ' · ' + (deviceFor(data, entity.deviceId)?.name || entity.deviceId), createdAt: stamp(), read: !data.settings.notifications })
}
function saveProject({ clientId, ...values }, existingId) {
  return mutate(data => {
    if (clientId !== undefined) {
      const client = clientDirectory(data).find(row => row.id === clientId && row.status === 'Active')
      if (!client) fail('Select an active client.')
      requireText(values.saleOrderNo)
      Object.assign(values, { client: client.name, location: values.state, amount: data.settings.amount, duration: data.settings.duration })
    }
    for (const key of ['name', 'client', 'location', 'state', 'installed']) requireText(values[key])
    if (values.completedOn && values.completedOn < values.installed) fail('Project Completed Date must be on or after Project Start Date.')
    if (values.phone && !/^[+\d][\d ()+-]{6,19}$/.test(values.phone)) fail('Enter a valid contact number.')
    validateValue('amount', values.amount)
    validateValue('duration', values.duration)
    const existing = projectFor(data, existingId)
    const projectId = existing?.id || projectNumbers(data.projects.length + 1)
    const record = existing || { id: projectId, createdAt: stamp(), qr: newQr(projectId) }
    for (const field of ['amount', 'duration']) recordConfig(data, record, field, values[field], true)
    Object.assign(record, values)
    if (!existing) {
      data.projects.unshift(record)
      log(data, 'QR Generation', { projectId, updated: record.qr.token })
    }
    log(data, existing ? 'Project Updates' : 'Project Creation', { projectId, updated: record.name })
    return record
  })
}
function validateMachineState(values) {
  if ('manualMaintenance' in values || ('status' in values && !['Active', 'Inactive', 'Archived'].includes(values.status))) {
    fail('Unsupported machine status.')
  }
}
function saveDevice(values, existingId, registration = false) {
  return mutate(data => {
    validateMachineState(values)
    const previous = deviceFor(data, existingId)
    if (existingId && (!previous || previous.status === 'Archived')) fail('Machine no longer available.')
    if (registration) {
      const project = projectFor(data, values.projectId)
      const client = clientDirectory(data).find(row => row.id === values.clientId && row.status === 'Active')
      const unassignedEdit = previous && !previous.projectId && !values.projectId
      if (!unassignedEdit && (!client || !project || project.status === 'Archived' || clientKey(project.client) !== clientKey(client.name))) {
        fail('Select a project belonging to the selected client.')
      }
      const machineId = values.deviceId.trim()
      values = { ...values, deviceId: machineId, name: previous && previous.name !== previous.deviceId ? previous.name : machineId,
        serial: previous && previous.serial !== previous.deviceId ? previous.serial : machineId,
        status: values.status === 'Inactive' ? 'Inactive' : 'Active' }
    }
    for (const key of ['name', 'deviceId', 'serial']) requireText(values[key])
    if (!registration && !deviceFor(data, existingId)?.toiletType) {
      requireText(values.location)
      requireText(values.installed)
    }
    if (values.projectId && !projectFor(data, values.projectId)) fail('Select an existing project.')
    if (data.devices.some(device => device.id !== existingId && (
      device.deviceId.toLowerCase() === values.deviceId.toLowerCase() || device.serial.toLowerCase() === values.serial.toLowerCase()
    ))) fail('Device ID and serial number must be unique.')
    for (const field of ['amount', 'duration']) if (values[field] !== null) validateValue(field, values[field])
    const existing = deviceFor(data, existingId)
    const deviceId = existing?.id || sthambhNumbers(data.devices.length + 1)
    const record = existing || { id: deviceId, createdAt: stamp(), heartbeat: null, connection: 'Offline',
      paymentEnabled: true, qr: newQr(deviceId) }
    if (existing && existing.projectId !== values.projectId) fail('The project is fixed after installation.')
    for (const field of ['amount', 'duration']) recordConfig(data, record, field, values[field], false)
    Object.assign(record, values)
    if (!existing) {
      data.devices.unshift(record)
      log(data, 'QR Generation', { projectId: record.projectId, deviceId, updated: record.qr.token })
    }
    log(data, existing ? 'Sthambh Updates' : 'Sthambh Creation', { projectId: record.projectId, deviceId, updated: record.name })
    return record
  })
}
function recordConfig(data, record, field, value, isProject) {
  const previous = record[field]
  if (previous === undefined || previous === value) return
  log(data, field === 'amount' ? 'Payment Amount Changes' : 'Shower Duration Changes',
    { projectId: isProject ? record.id : record.projectId, deviceId: isProject ? '' : record.id,
      field, previous: previous ?? 'Project default', updated: value ?? 'Project default' })
}
function updateEntity(isProject, entityId, changes) {
  return mutate(data => {
    if (!isProject) validateMachineState(changes)
    const record = isProject ? projectFor(data, entityId) : deviceFor(data, entityId)
    if (!record) fail('Record unavailable.')
    const values = (item) => Object.fromEntries(Object.keys(changes).map(key => [key, item[key]]))
    const previous = JSON.stringify(values(record))
    Object.assign(record, changes)
    log(data, isProject ? 'Project Updates' : 'Sthambh Updates', {
      projectId: isProject ? entityId : record.projectId, deviceId: isProject ? '' : entityId,
      previous, updated: JSON.stringify(values(record)),
    })
  })
}
export const projects = { save: saveProject, update: (id, changes) => updateEntity(true, id, changes) }
export const devices = { save: saveDevice, register: (values, existingId) => saveDevice(values, existingId, true),
  heartbeat: id => mutate(data => {
    const device = deviceFor(data, id)
    if (!device || device.status === 'Archived') fail('Unknown machine.')
    device.heartbeat = stamp()
    device.connection = 'Online'
  }), update: (id, changes) => updateEntity(false, id, changes),
  changePcb: (sourceId, currentId, { targetId, newId }) => mutate(data => {
    const source = deviceFor(data, sourceId)
    if (!source || source.status === 'Archived' || source.deviceId !== currentId || projectFor(data, source.projectId)) {
      fail('This PCB has changed or is already assigned. Reopen the form.')
    }
    if (newId !== undefined) {
      const next = newId.trim()
      requireText(next)
      if (data.devices.some(row => row.deviceId.toLowerCase() === next.toLowerCase())) fail('Choose an unused PCB ID.')
      source.deviceId = next
      log(data, 'PCB ID changed', { deviceId: sourceId, previous: currentId, updated: next })
      return
    }
    const target = deviceFor(data, targetId)
    if (!canLinkPcb(data, target)) fail('Select an available pre-registered machine.')
    target.pcbId = currentId
    target.connection = source.connection
    target.heartbeat = source.heartbeat
    source.status = 'Archived'
    source.qr.enabled = false
    log(data, 'PCB linked', { projectId: target.projectId, deviceId: target.id, updated: currentId,
      description: currentId + ' linked to ' + target.deviceId })
  }),
  assign: (deviceId, projectId) => mutate(data => {
    const device = deviceFor(data, deviceId)
    const project = projectFor(data, projectId)
    if (!device || projectFor(data, device.projectId)) fail('This machine is already assigned or unavailable.')
    if (!project || project.status === 'Archived') fail('Select an available project.')
    device.projectId = projectId
    log(data, 'Machine assigned', { projectId, deviceId, updated: project.name, description: device.name + ' assigned to ' + project.name })
  }),
  simulate: (deviceId) => mutate(data => {
    const device = deviceFor(data, deviceId)
    const previous = connectionState(device)
    device.connection = previous === 'Online' ? 'Offline' : 'Online'
    if (device.connection === 'Online') device.heartbeat = stamp()
    log(data, 'Device Status Changes', { projectId: device.projectId, deviceId, previous, updated: device.connection })
    alert(data, 'Device ' + device.connection, { projectId: device.projectId, deviceId }, device.connection === 'Online' ? 'Info' : 'Critical')
  }) }
export const configuration = { save: (field, projectId, scope, deviceIds, value) => mutate(data => {
  if (value !== null) validateValue(field, value)
  const project = projectFor(data, projectId)
  if (!project) fail('Select a project.')
  if (scope === 'Project default') {
    if (value === null) fail('Enter a project default.')
    recordConfig(data, project, field, value, true)
    project[field] = value
    return
  }
  const targets = data.devices.filter(device => device.projectId === projectId && (scope === 'Entire project' || deviceIds.includes(device.id)))
  if (!targets.length) fail('Select at least one Sthambh.')
  for (const device of targets) {
    recordConfig(data, device, field, value, false)
    device[field] = value
  }
}) }
export const qr = {
  lookup(data, kind, token) {
    if (kind === 'project') return data.projects.find(item => item.qr.token === token)
    if (kind === 'sthambh') return data.devices.find(item => item.qr.token === token)
  },
  update: (isProject, entityId, operation) => mutate(data => {
    const record = isProject ? projectFor(data, entityId) : deviceFor(data, entityId)
    const previous = record.qr.token
    if (operation === 'regenerate') record.qr = { ...newQr(entityId), enabled: record.qr.enabled }
    else record.qr.enabled = !record.qr.enabled
    log(data, operation === 'regenerate' ? 'QR Regeneration' : 'QR Status Changes', {
      projectId: isProject ? entityId : record.projectId, deviceId: isProject ? '' : entityId,
      previous: operation === 'regenerate' ? previous : !record.qr.enabled,
      updated: operation === 'regenerate' ? record.qr.token : record.qr.enabled,
    })
  }),
  scan: (kind, token, visitId) => mutate(data => {
    const owner = qr.lookup(data, kind, token)
    if (!owner || data.scans.some(scan => scan.id === visitId)) return { changed: false }
    const isProject = kind === 'project'
    data.scans.unshift({ id: visitId, projectId: isProject ? owner.id : owner.projectId,
      deviceId: isProject ? '' : owner.id, qrOwnerId: owner.id, qrType: isProject ? 'Project QR' : 'Sthambh QR', createdAt: stamp() })
  }),
}
export const payments = {
  begin: ({ kind, token, deviceId, attemptId, outcome, visitId }) => mutate(data => {
    const existing = data.transactions.find(item => item.id === attemptId)
    if (existing) return { changed: false, transaction: existing }
    const owner = qr.lookup(data, kind, token)
    const device = deviceFor(data, deviceId)
    const project = projectFor(data, device?.projectId)
    const isProject = kind === 'project'
    if (!owner?.qr.enabled || !device || !project || owner.id !== (isProject ? project.id : deviceId)) fail('This payment link is unavailable.')
    if (availability(data, device) !== 'Available') fail('This Sthambh is currently unavailable.')
    if (data.transactions.some(item => item.deviceId === deviceId && item.status === 'Pending' && item.readyAt)) fail('A demo payment is already processing.')
    const scan = data.scans.find(item => item.id === visitId)
    if (scan && !scan.deviceId) scan.deviceId = deviceId
    const transaction = { id: attemptId, projectId: project.id, deviceId, qrOwnerId: owner.id,
      qrToken: token, paymentMode: 'UPI (QR Code)', qrType: isProject ? 'Project QR' : 'Sthambh QR', amount: effective(device, project, 'amount'),
      duration: effective(device, project, 'duration'), status: 'Pending', refund: 'None', outcome,
      createdAt: stamp(), readyAt: Date.now() + 1000 }
    data.transactions.unshift(transaction)
    return { transaction }
  }),
  reconcile: (now = Date.now()) => mutate(data => {
    let changed = false
    for (const transaction of data.transactions) {
      if (transaction.status !== 'Pending' || !transaction.readyAt || transaction.readyAt > now) continue
      changed = true
      if (['Failed', 'Cancelled'].includes(transaction.outcome)) {
        transaction.status = transaction.outcome
        if (transaction.status === 'Failed') alert(data, 'Payment Failed', transaction, 'Warning')
        continue
      }
      transaction.status = 'Successful'
      alert(data, 'Payment Successful', transaction)
      const device = deviceFor(data, transaction.deviceId)
      const failed = transaction.outcome === 'Activation Failed' || availability(data, device, now) !== 'Available'
      const startsAt = transaction.readyAt + 1400
      const endsAt = startsAt + transaction.duration * 1000
      data.sessions.unshift({ id: id('SES'), transactionId: transaction.id, projectId: transaction.projectId,
        deviceId: transaction.deviceId, duration: transaction.duration, startsAt,
        endsAt, status: failed ? 'Activation Failed' : 'Scheduled' })
      if (failed) alert(data, 'Shower Activation Failed', transaction, 'Critical')
    }
    for (const session of data.sessions) {
      if (session.status === 'Scheduled' && sessionState(session, now) === 'Completed') {
        session.status = 'Completed'
        changed = true
      }
    }
    return { changed }
  }),
}
export const transactions = { forRecord: (data, id) => data.transactions.filter(item =>
  item.deviceId === id || item.projectId === id || item.qrOwnerId === id) }
export const notifications = { mark: (id) => mutate(data => {
  for (const alert of data.alerts) if (!id || alert.id === id) alert.read = true
}) }
export const users = { save: (values, existingId) => mutate(data => {
  for (const field of ['name', 'phone']) requireText(values[field])
  if (values.email && data.users.some(item => item.id !== existingId && item.email?.toLowerCase() === values.email.toLowerCase())) fail('This email is already in use.')
  const existing = data.users.find(item => item.id === existingId)
  const record = existing || { id: id('USR'), createdAt: stamp() }
  const previous = existing ? [record.name, record.role, record.status].join(' · ') : ''
  Object.assign(record, values)
  if (!existing) data.users.unshift(record)
  if (record.status !== 'Active' && data.settings.actorId === record.id) data.settings.actorId = data.users.find(user => user.status === 'Active')?.id || ''
  log(data, 'User Management Actions', { previous, updated: [record.name, record.role, record.status].join(' · ') })
}) }
export const settings = {
  save: (values) => mutate(data => {
    validateValue('amount', values.amount)
    validateValue('duration', values.duration)
    Object.assign(data.settings, values)
  }),
  reset: () => mutate(data => Object.assign(data, seed())),
}
export const clients = {
  save: (values, existingId) => mutate(data => {
    const directory = clientDirectory(data)
    requireText(values.name)
    const email = (values.contactEmail ?? values.email ?? '').trim()
    values = { ...values, phone: String(values.phone ?? '').trim(), email, contactEmail: email }
    const others = directory.filter(client => client.id !== existingId)
    if (others.some(client => String(client.phone).trim() === values.phone)) fail('This mobile number is already in use.')
    if (email && others.some(client => clientKey(client.contactEmail || client.email) === clientKey(email))) fail('This email is already in use.')
    requireText(values.phone)
    if (!/^\d{10}$/.test(values.phone)) fail('Phone number must contain exactly 10 digits.')
    if (!existingId) requireText(values.passwordCredential?.hash)
    for (const field of ['address', 'state', 'district', 'city', 'type', 'logo']) requireText(values[field])
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) fail('Enter a valid email address.')
    if (values.contactMobile && !/^\d{10}$/.test(values.contactMobile)) fail('Contact mobile must contain exactly 10 digits.')
    if (directory.some(client => client.id !== existingId && clientKey(client.name) === clientKey(values.name))) fail('This client name is already in use.')
    const existing = directory.find(client => client.id === existingId)
    if (existingId && !existing) fail('Client no longer available.')
    if (!values.passwordCredential) delete values.passwordCredential
    const record = existing || { id: id('CLIENT'), status: 'Active' }
    if (existing) {
      const previous = clientKey(existing.name)
      data.projects.forEach(project => { if (clientKey(project.client) === previous) project.client = values.name })
    }
    Object.assign(record, values)
    data.clients = existing ? directory : [record, ...directory]
    log(data, existing ? 'Client updated' : 'Client created', { updated: record.name })
  }),
  archive: (id) => mutate(data => {
    const directory = clientDirectory(data)
    const client = directory.find(item => item.id === id)
    if (!client) fail('Client unavailable.')
    client.status = 'Archived'
    data.clients = directory
    log(data, 'Client archived', { updated: client.name })
  }),
}
export const needsReconciliation = (data, now) => data.transactions.some(item =>
  item.status === 'Pending' && item.readyAt && item.readyAt <= now) ||
  data.sessions.some(item => item.status === 'Scheduled' && item.endsAt <= now)




