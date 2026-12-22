export const roles = ['Super Admin', 'Project Admin', 'Operator']
export const maintenanceStatuses = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed']
export const paymentStatuses = ['Successful', 'Failed', 'Pending', 'Cancelled', 'Refunded']
export const id = (prefix) => prefix + '-' + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('')
export const projectNumbers = (number) => 'PRJ-' + String(number).padStart(4, '0')
export const sthambhNumbers = (number) => 'STH-' + String(number).padStart(4, '0')
export const newQr = (owner, token) => ({ token: token || id(owner), enabled: true, createdAt: new Date().toISOString() })

export function seed(now = Date.now()) {
  const stamp = (days, minutes = 0) => new Date(now - days * 86400000 - minutes * 60000).toISOString()
  const projects = [
    ['Godavari Ghats', 'Nashik Municipal Corporation', 'Nashik', 10, 30, 'Active'],
    ['Riverfront Amenities', 'Pune Municipal Corporation', 'Pune', 15, 60, 'Active'],
    ['Coastal Facilities', 'Mumbai Civic Services', 'Mumbai', 20, 120, 'Inactive'],
  ].map(([name, client, location, amount, duration, status], index) => {
    const id = projectNumbers(index + 1)
    return { id, name, client, location, city: location, district: location, state: 'Maharashtra',
      address: location + ', Maharashtra', contact: 'Site Office', phone: '0000000000', installed: '2025-03-10',
      createdAt: stamp(150), amount, duration, status, description: 'Public shower installation', qr: newQr(id, 'demo-' + id.toLowerCase()) }
  })
  const devices = [
    [0, 'Ramkund North', 'Online', null, null],
    [0, 'Ramkund South', 'Online', 5, 45],
    [0, 'Panchavati', 'Offline', null, null],
    [1, 'Sangam Ghat', 'Online', null, null],
    [1, 'Riverside Pavilion', 'Online', 20, 90],
    [2, 'Seaside Pavilion', 'Offline', null, null],
  ].map(([projectIndex, name, connection, amount, duration], index) => {
    const id = sthambhNumbers(index + 1)
    return { id, name, projectId: projects[projectIndex].id, deviceId: 'DEVICE-' + (101 + index), serial: 'AS-10' + index,
      location: name + ', ' + projects[projectIndex].location, installed: '2025-03-15', amount, duration, status: 'Active',
      connection, paymentEnabled: true, manualMaintenance: false, heartbeat: stamp(0, index === 2 ? 180 : index),
      qr: newQr(id, 'demo-' + id.toLowerCase()), createdAt: stamp(145) }
  })
  const sessions = []
  const scans = []
  const transactions = Array.from({ length: 84 }, (_, index) => {
    const device = devices[index % devices.length]
    const project = projects.find(row => row.id === device.projectId)
    const qrType = index % 3 === 0 ? 'Project QR' : 'Sthambh QR'
    const qrOwner = qrType === 'Project QR' ? project : device
    const createdAt = stamp(Math.floor(index / 4), index % 4 * 41)
    const status = index % 19 === 11 ? 'Refunded' : index % 11 === 5 ? 'Pending' :
      index % 13 === 7 ? 'Cancelled' : index % 7 === 4 ? 'Failed' : 'Successful'
    const transaction = {
      id: 'TX-DEMO-' + (1001 + index), projectId: project.id, deviceId: device.id, qrType,
      qrOwnerId: qrOwner.id, qrToken: qrOwner.qr.token, status, createdAt,
      amount: device.amount ?? project.amount, duration: device.duration ?? project.duration,
      refund: status === 'Refunded' ? 'Refunded' : 'None',
    }
    scans.push({ id: 'SCAN-' + index, projectId: project.id, deviceId: qrType === 'Sthambh QR' ? device.id : '', qrOwnerId: qrOwner.id, qrType, createdAt })
    if (status === 'Successful' || status === 'Refunded') {
      const startsAt = Date.parse(createdAt) - 120000
      sessions.push({ id: 'SES-DEMO-' + index, transactionId: transaction.id, projectId: project.id,
        deviceId: device.id, duration: transaction.duration, startsAt, endsAt: startsAt + transaction.duration * 1000, status: 'Completed' })
    }
    return transaction
  })
  const alerts = [
    ['Device Offline', 'Critical'], ['Device Online', 'Info'], ['Payment Successful', 'Info'],
    ['Payment Failed', 'Warning'], ['Shower Activation Failed', 'Critical'], ['Shower Duration Exceeded', 'Warning'],
    ['Device Communication Failure', 'Critical'], ['Maintenance Required', 'Warning'], ['Refund Pending', 'Warning'],
  ].map(([type, severity], index) => ({ id: 'ALT-' + (index + 1), type, severity, message: type + ' at ' + devices[index % 6].name,
    projectId: devices[index % 6].projectId, deviceId: devices[index % 6].id, createdAt: stamp(0, index * 25), read: index > 3 }))
  const users = roles.map((role, index) => ({ id: 'USR-00' + (index + 1), name: ['Demo Administrator', 'Project Coordinator', 'Site Operator'][index],
    email: ['admin', 'coordinator', 'operator'][index] + '@example.test', phone: '0000000000', role,
    projectIds: index ? [projects[index - 1].id] : projects.map(project => project.id), status: 'Active', createdAt: stamp(120) }))
  const maintenance = [{ id: 'MNT-001', projectId: projects[1].id, deviceId: devices[4].id, issue: 'Inspect low flow sensor',
    type: 'Preventive', technician: 'Demo Technician', status: 'Assigned', createdAt: stamp(1), resolvedAt: '', notes: '' }]
  const activity = ['Project Creation', 'Project Updates', 'Sthambh Creation', 'Sthambh Updates', 'QR Generation', 'QR Regeneration',
    'Payment Amount Changes', 'Shower Duration Changes', 'Device Status Changes', 'Maintenance Updates', 'User Management Actions'].map((type, index) => ({
    id: 'LOG-' + index, type, projectId: projects[0].id, deviceId: index > 1 ? devices[0].id : '',
    previous: index === 6 ? 8 : index === 7 ? 20 : index === 8 ? 'Offline' : '',
    updated: index === 6 ? 10 : index === 7 ? 30 : index === 8 ? 'Online' : 'Recorded',
    field: index === 6 ? 'amount' : index === 7 ? 'duration' : '',
    actor: users[0].name, createdAt: stamp(index + 1), description: 'Demo ' + type.toLowerCase(),
  }))
  for (const [index, name] of ['Warehouse Unit A', 'Warehouse Unit B'].entries()) {
    const id = sthambhNumbers(devices.length + 1)
    devices.push({ id, name, projectId: '', deviceId: 'DEMO-SPARE-' + (index + 1), serial: 'AS-SPARE-' + (index + 1),
      location: 'Nashik', installed: '2025-03-15', amount: null, duration: null, status: 'Inactive',
      connection: 'Online', paymentEnabled: true, manualMaintenance: false, heartbeat: stamp(0), qr: newQr(id, 'demo-' + id.toLowerCase()), createdAt: stamp(0) })
  }
  return { version: 1, projects, devices, scans, transactions, sessions, alerts, maintenance, users, clients: [], activity,
    settings: { company: 'Aarya Innovtech', currency: 'INR', dateFormat: 'en-IN', amount: 10, duration: 60,
      notifications: true, actorId: users[0].id } }
}

