import { useState } from 'react'

import { Check, Pencil, Power } from 'lucide-react'
import Modal from '../components/Modal.jsx'
import { Btn, Details, ExportButtons, Filter, IconAction, Page, RecordForm, RecordTable, ScopeFilters, SearchBox,
  calendar, col, exportOptions, opts, projectCol, run, searchRows, statusCol, useAddShortcut, useFilters, visibleTableColumns } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { roles } from '../mock/seed.js'
import { notifications, users } from '../services/demo.js'
import { clientDirectory, deviceFor, matches, nameOf, projectFor } from '../services/selectors.js'
import { activityColumns } from './Configuration.jsx'

export const deviceCol = (data) => col('Amrut Sthambh', row => nameOf(deviceFor(data, row.deviceId)))
export const alertColumns = (data) => [
  col('Alert ID', 'id'), col('Alert', 'type'), statusCol('Severity', 'severity'), projectCol(data), deviceCol(data),
  col('Message', 'message'), statusCol('Read status', row => row.read ? 'Read' : 'Unread'), calendar('createdAt', 'Date and time'),
]
const userColumns = (data) => [
  col('User ID', 'id'), col('Full name', 'name'), col('Email', 'email'), col('Contact number', 'phone'),
  col('Role', 'role'), col('Assigned projects', row => row.projectIds.map(id => nameOf(projectFor(data, id))).join(', ')),
  statusCol('Account status', 'status'), calendar('createdAt'),
]
const statuses = ['Active', 'Inactive']
export const field = (key, label, props = {}) => ({ key, label, ...props })
export const select = (key, label, options, props = {}) => field(key, label, { options, ...props })
const required = { required: true }
const userRoles = [...new Set([...roles, 'HR', 'Maintenance Head'])]
const newUser = { role: 'Maintenance Head', status: 'Active', projectIds: [] }
export function OperationPanel({ mode, projectId, deviceId, directory = false }) {
  const { data } = useDemo()
  const [filters, change] = useFilters()
  const [recordBeingEdited, setEditing] = useState(null)
  const [shown, setShown] = useState(null)
  const alerts = mode === 'alerts'
  const people = mode === 'users'
  const [addShortcut, closeShortcut] = useAddShortcut(people)
  const editing = recordBeingEdited || (addShortcut ? newUser : null)
  const base = alerts ? data.alerts : people ? data.users : data.activity
  const columns = alerts ? alertColumns(data) : people ? userColumns(data) : activityColumns(data)
  const summary = alerts ? ['Alert', 'Severity', 'Project', 'Read status', 'Date and time']
      : people ? ['Full name', 'Email', 'Role', 'Assigned projects', 'Account status']
        : ['Activity ID', 'Activity type', 'Project', 'Performed by', 'Date and time']
  const active = { ...filters, projectId: projectId || filters.projectId, deviceId: deviceId || filters.deviceId }
  const filtered = base.filter(row => (people ? (!active.projectId || row.projectIds.includes(active.projectId)) &&
    (!active.status || row.status === active.status) : matches(row, active)) &&
    (!active.severity || row.severity === active.severity) && (!active.read || row.read === (active.read === 'Read')) &&
    (!active.role || row.role === active.role) && (!active.type || row.type === active.type))
  const rows = searchRows(filtered, columns, filters.query || '')
  const detail = base.find(row => row.id === shown)
  const title = alerts ? 'Alerts and notifications' : people ? 'User management' : 'Activity logs'
  const schema = [
    field('name', 'Name', { ...required, placeholder: 'e.g. John Doe' }),
    field('phone', 'Mobile Number', { ...required, type: 'tel', placeholder: '10-digit mobile', pattern: '[0-9]{10}' }),
    field('email', 'Email', { type: 'email', placeholder: 'Email address' }),
    field('password', 'Password', { ...(!recordBeingEdited?.id ? required : {}), type: 'password', placeholder: 'Login password', minLength: 8 }),
    select('role', 'Role', opts(userRoles), required),
    select('state', 'Assign State', [['', '-- All States --'], ...opts([...new Set(data.projects.map(row => row.state).filter(Boolean))])]),
    select('clientId', 'Assign Client', [['', '-- All Clients --'], ...opts(clientDirectory(data))]),
    select('projectId', 'Assign Project', [['', '-- All Projects --'], ...opts(data.projects)]),
    select('status', 'Status', opts(statuses), required),
  ]
  return <div className="demo-stack">
    <div className={directory ? 'demo-reference-actions' : 'demo-section-heading'}>
      {!directory && <h3>{title}</h3>}<div className="demo-actions">
      {people && <Btn primary onClick={() => setEditing(newUser)}>Add user</Btn>}
      {alerts && <Btn primary disabled={!base.some(row => !row.read)} onClick={() => run(() => notifications.mark(), 'All notifications marked read')}>Mark all as read</Btn>}
      {!directory && <ExportButtons title={title} columns={columns} pdfColumns={visibleTableColumns(columns, summary)} rows={rows} options={exportOptions(data, active)} />}
    </div></div>
    {directory ? <SearchBox label="Search operations staff" placeholder="Search staff by Name, Email, or Role…" value={filters.query || ''}
      onChange={value => change('query', value)} /> : <div className="demo-filters">
      <SearchBox value={filters.query || ''} onChange={value => change('query', value)} />
      <ScopeFilters filters={active} change={change} projects={!projectId} devices={!people && !deviceId} dates={!people} />
      {people && <Filter label="Status" value={filters.status} onChange={value => change('status', value)}
        options={[['', 'All statuses'], ...opts(statuses)]} />}
      {people && <Filter label="Role" value={filters.role} onChange={value => change('role', value)} options={[['', 'All roles'], ...opts(roles)]} />}
      {alerts && <>
        <Filter label="Severity" value={filters.severity} onChange={value => change('severity', value)}
          options={[['', 'All severities'], ...opts(['Critical', 'Warning', 'Info'])]} />
        <Filter label="Read status" value={filters.read} onChange={value => change('read', value)}
          options={[['', 'All notifications'], ...opts(['Read', 'Unread'])]} />
      </>}
      {!alerts && !people && <Filter label="Activity type" value={filters.type} onChange={value => change('type', value)}
        options={[['', 'All types'], ...opts([...new Set(base.map(row => row.type))].sort())]} />}
    </div>}
    <RecordTable columns={columns} rows={rows} summary={summary} onView={row => setShown(row.id)} actions={row => <>
      {people && <IconAction icon={Pencil} label={'Edit · ' + (row.name || row.id)}
        onClick={() => setEditing(row)} />}
      {people && <IconAction icon={Power} label={(row.status === 'Active' ? 'Deactivate · ' : 'Activate · ') + row.name}
        onClick={() => run(() => users.save({ ...row, status: row.status === 'Active' ? 'Inactive' : 'Active' }, row.id), 'Account status updated')} />}
      {alerts && !row.read && <IconAction icon={Check} label={'Mark as read · ' + row.id}
        onClick={() => run(() => notifications.mark(row.id), 'Notification marked read')} />}
    </>} />
    {detail && <Modal isOpen title={detail.id} onClose={() => setShown(null)}><Details columns={columns} row={detail} /></Modal>}
    {editing && <RecordForm title={editing.id ? 'Edit User' : 'Add New User'}
      modalClassName={people ? 'demo-project-create' : undefined}
      schema={schema} initial={people ? { ...editing, projectId: editing.projectIds?.[0] || '' } : editing}
      close={() => { setEditing(null); closeShortcut() }}
      save={values => users.save({ ...values, projectIds: values.projectId ? [values.projectId] : [] }, editing.id)} />}
  </div>
}

export const ActivityPanel = (props) => <OperationPanel mode="activity" {...props} />
export default function Operations({ mode }) {
  const titles = { alerts: 'Alerts and Notifications', users: 'User Management', activity: 'Activity Logs' }
  return <Page title={titles[mode] || titles.activity}><OperationPanel key={mode} mode={mode} /></Page>
}



