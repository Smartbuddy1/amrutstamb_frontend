import { useState } from 'react'
import { Link, useParams, useOutletContext } from 'react-router-dom'
import { Download, Pencil, QrCode, Tag, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import { download } from '../utils/exportUtils.js'
import { Badge, Btn, Confirm, Details, ExportButtons, IconAction, Page, RecordForm, RecordTable, SearchBox,
  calendar, col, currency, exportOptions, opts, projectCol, run, searchRows, statusCol, useAddShortcut } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { projectNumbers, sthambhNumbers } from '../mock/seed.js'
import { projects, devices, transactions } from '../services/demo.js'
import { availability, clientDirectory, effective, openMaintenance, paid, projectFor, revenue } from '../services/selectors.js'
import { scopedDashboard, sessionRows } from '../services/reports.js'
import { ConfigurationPanel } from './Configuration.jsx'
import { DashboardCharts, sessionColumns, SummaryCards } from './Dashboard.jsx'
import { field, select, MaintenancePanel, ActivityPanel } from './Operations.jsx'
import { QRPanel, paymentLink } from './QrManagement.jsx'
import { ReportsPanel } from './Reports.jsx'
import { TransactionPanel, transactionRows } from './Transactions.jsx'
import RegisterMachine from './RegisterMachine.jsx'
import AssignPcb from './AssignPcb.jsx'
import Modal from '../components/Modal.jsx'
import { QRCodeCanvas } from 'qrcode.react'

const states = ['Active', 'Inactive', 'Completed', 'Archived']
const projectStates = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
]
const req = { required: true }
const num = { type: 'number' }
const tel = { type: 'tel', pattern: '[+0-9 \\(\\)\\-]{7,20}' }
const paymentField = (label, props) => field('amount', label, { ...num, min: 0.01, max: 100000, step: 0.01, ...props })
const durationField = (label, props) => field('duration', label, { ...num, min: 1, max: 86400, step: 1, ...props })
export function projectColumns(data) {
  const current = row => transactions.forRecord(data, row.id)
  return [
    col('Project ID', 'id'), col('Project name', 'name'), col('Client', 'client'), col('Location', 'location'),
    col('Total Sthambhs', row => data.devices.filter(item => item.projectId === row.id).length),
    col('Active Sthambhs', row => data.devices.filter(item => item.projectId === row.id && item.status === 'Active').length),
    col('Transactions', row => current(row).length), currency('Revenue', row => revenue(current(row)), data.settings.currency),
    currency('Default amount', 'amount', data.settings.currency), col('Default duration (s)', 'duration'),
    col('Project QR', row => paymentLink(true, row.qr.token), (link, row) => <Badge value={row.qr.enabled ? 'Enabled' : 'Disabled'} />),
    statusCol('Project status', 'status'), calendar('createdAt'),
  ]
}
export function deviceColumns(data, now) {
  const project = row => projectFor(data, row.projectId)
  return [
    col('Sthambh ID', 'id'), col('Amrut Sthambh', 'name'), projectCol(data), col('Device ID', 'deviceId'), col('Serial number', 'serial'),
    col('Linked PCB ID', 'pcbId'), col('Location', 'location'), col('Installed', 'installed'),
    currency('Payment amount', row => effective(row, project(row), 'amount'), data.settings.currency),
    col('Water Off After (s)', row => effective(row, project(row), 'duration')),
    col('Sthambh QR', row => paymentLink(false, row.qr.token), (link, row) => <Badge value={row.qr.enabled ? 'Enabled' : 'Disabled'} />),
    statusCol('Device status', 'connection'), statusCol('Shower status', row => data.sessions.some(item =>
      item.deviceId === row.id && item.status === 'Scheduled' && item.startsAt <= now && item.endsAt > now) ? 'Running' : 'Off'),
    calendar('heartbeat', 'Last communication'), statusCol('Maintenance status', row => row.manualMaintenance || openMaintenance(data, row.id) ? 'Maintenance' : 'Clear'),
    statusCol('Operational status', 'status'), statusCol('Availability', row => availability(data, row, now)),
    statusCol('Payment status', row => row.paymentEnabled ? 'Enabled' : 'Disabled'),
    col('State', 'state'), col('District', 'district'), col('City', 'city'),
    col('Address', 'address'), col('GPS Latitude', 'latitude'), col('GPS Longitude', 'longitude'),
    col('PO Date', 'poDate'), col('Dispatch Date', 'dispatchDate'), col('Wall Clean Mode', 'wallCleanMode'),
    col('Flush Time (s)', 'flushTime'), col('Floor Time (s)', 'floorTime'), col('Wall Time (s)', 'wallTime'),
    col('No. of Seats', 'seats'), col('Payment Modes Supported', row => row.paymentModes?.join(', ')),
  ]
}
const projectDetailFields = [
  col('Address', 'address'), col('City', 'city'), col('District', 'district'), col('State', 'state'),
  col('Contact person', 'contact'), col('Contact number', 'phone'), col('Project Start Date', 'installed'),
  col('Work Order No', 'workOrderNo'), col('Sale Order No', 'saleOrderNo'), col('Project Completed Date', 'completedOn'),
]
function NewProjectForm({ close }) {
  const { data } = useDemo()
  const clients = clientDirectory(data).filter(row => row.status === 'Active')
  const schema = [
    select('clientId', 'Client Name', [['', '-- Select Client --'], ...opts(clients)], req),
    field('name', 'Project Name', req),
    field('workOrderNo', 'Work Order No'),
    field('saleOrderNo', 'Sale Order No', req),
    select('state', 'State', [['', '-- Select State --'], ...opts(projectStates)], req),
    field('installed', 'Project Start Date', { ...req, type: 'date' }),
    select('status', 'Project Status', [['', '-- Select Status --'], ['Active', 'Ongoing'], ['Inactive', 'Inactive'], ['Completed', 'Completed']], req),
    field('completedOn', 'Project Completed Date', { type: 'date' }),
    field('description', 'Remarks', { textarea: true }),
  ]
  return <RecordForm title="Project Details" saveLabel="Save Project" modalClassName="demo-project-create" schema={schema} initial={{}}
    save={values => projects.save(values)} close={close} success="Project created and payment QR generated" />
}
function EntityEditor({ isProject, existing, projectId, close }) {
  const { data } = useDemo()
  const p = projectFor(data, projectId)
  const options = [['', 'Select project'], ...opts(data.projects.filter(row => row.status !== 'Archived' || row.id === existing?.projectId))]
  const entityId = existing?.id || (isProject ? projectNumbers(data.projects.length + 1) : sthambhNumbers(data.devices.length + 1))
  const schema = isProject ? [
    field('name', 'Project name', req), field('generated', 'Project ID (automatic)', { readOnly: true, value: entityId }),
    field('client', 'Client or organization', req), field('location', 'Project location', req),
    field('address', 'Complete address', { textarea: true }), field('city', 'City'),
    field('district', 'District'), field('state', 'State', req), field('contact', 'Contact person'),
    field('phone', 'Contact number', tel), field('installed', 'Project Start Date', { ...req, type: 'date' }),
    field('workOrderNo', 'Work Order No'), field('saleOrderNo', 'Sale Order No', { required: !!existing?.saleOrderNo }),
    field('completedOn', 'Project Completed Date', { type: 'date' }),
    field('description', 'Project description', { textarea: true }),
    paymentField('Default payment amount (' + data.settings.currency + ')', req), durationField('Default shower duration (seconds)', req),
    select('status', 'Project status', opts(states), req),
  ] : [
    select('projectId', 'Project', [['', 'Unassigned'], ...options.slice(1)], { disabled: !!existing }),
    field('name', 'Sthambh name', req), field('generated', 'Sthambh ID (automatic)', { readOnly: true, value: entityId }),
    field('deviceId', 'Device ID', req), field('serial', 'Device serial number', req),
    field('location', 'Installation location', req), field('installed', 'Installation date', { ...req, type: 'date' }),
    paymentField('Payment amount (' + data.settings.currency + ')', { hint: 'Leave blank to inherit the project default.' }),
    durationField('Water Off After (s)', { hint: 'Leave blank to inherit the project default.' }),
    select('status', 'Operational status', opts(states.slice(0, 2)), req), field('description', 'Description', { textarea: true }),
  ]
  const label = isProject ? 'project' : 'machine'
  const service = isProject ? projects : devices
  return <RecordForm title={existing ? 'Edit ' + label : 'Register Machine'} schema={schema} close={close} save={values => service.save(values, existing?.id)}
    success={existing ? 'Changes saved' : 'Sthambh created and payment QR generated'}
    modalClassName={isProject ? 'demo-project-create' : undefined}
    initial={existing || { status: 'Active', projectId: p?.id || '' }} />
}
function ProjectDirectory({ readOnly = false, clientId }) {
  const { data } = useDemo()
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState(null)
  const [archive, setArchive] = useState(null)
  const [addShortcut, closeShortcut] = useAddShortcut()
  const key = search.trim().toLowerCase()
  const clientName = clientId ? clientDirectory(data).find(row => row.id === clientId)?.name : null
  const rows = data.projects.filter(row => row.status !== 'Archived' && (!clientName || row.client === clientName) &&
    (!key || [row.name, row.client].some(value => value.toLowerCase().includes(key))))
  const formatDate = new Intl.DateTimeFormat(data.settings.dateFormat, { dateStyle: 'short' })
  return <Page className="demo-reference-page" title="Projects" description="Manage projects and their assigned machines."
    actions={!readOnly && <Btn primary onClick={() => setEditor({})}>Create Project</Btn>}>
    <SearchBox label="Search projects" placeholder="Search projects by Name or Client..." value={search} onChange={setSearch} />
    {rows.length ? <div className="demo-project-cards">
      {rows.map(row => <article className="demo-section demo-project-card" key={row.id}>
        <div className="demo-section-heading">
          <h2><Link to={'/projects/' + row.id}>{row.name}</Link></h2>
          <span className="demo-project-status">{row.status === 'Active' ? 'Ongoing' : row.status}</span>
        </div>
        <div className="demo-project-copy"><p>Client: <strong>{row.client}</strong></p>{row.description && <p>{row.description}</p>}</div>
        <div className="demo-project-footer">
          <span>{row.installed ? 'Start: ' + formatDate.format(new Date(row.installed + 'T00:00:00')) : 'Start date unavailable'}</span>
          {!readOnly && <div className="demo-actions">
            <IconAction icon={Pencil} label={'Edit ? ' + row.name} onClick={() => setEditor(row)} />
            <IconAction icon={Trash2} danger label={'Archive ? ' + row.name} onClick={() => setArchive(row)} />
          </div>}
        </div>
      </article>)}
    </div> : <p className="demo-empty">No projects match your search.</p>}
    {editor?.id ? <EntityEditor isProject existing={editor} close={() => setEditor(null)} /> :
      (editor || addShortcut) && <NewProjectForm close={() => { setEditor(null); closeShortcut() }} />}
    {archive && <Confirm title="Archive this project?" close={() => setArchive(null)}
      action={() => projects.update(archive.id, { status: 'Archived' })} success="Project archived">
      {archive.name} will be removed from the project list. Its history will be preserved.
    </Confirm>}
  </Page>
}

function MachineDetails({ machine: m, project, status, close, children }) {
  const gps = [m.latitude, m.longitude]
  const modes = [['Free', 'Free (Button)'], ['Coin', 'Coin Acceptor'], ['UPI', 'UPI (QR Code)']]
  const rows = [
    ['Machine ID', m.deviceId], ['Client Name', project?.client], ['State', m.state ?? project?.state],
    ['District', m.district ?? project?.district], ['City', m.city ?? project?.city], ['Address', m.address || m.location],
    ['GPS Location', gps.every(v => v != null && v !== '') ? gps.join(', ') : null], ['Project Name', project?.name],
    ['Toilet Type', m.toiletType], ['PO Date', m.poDate], ['Installation Date', m.installed],
    ['Uses Amount (Rs.)', effective(m, project, 'amount')], ['Status', status],
    ['Water Off After (Sec.)', effective(m, project, 'duration')],
    ['Payment Modes', modes.map(([name, key]) => <div key={key}>{name}: {m.paymentModes?.includes(key) ? 'Yes' : 'No'}</div>)],
    ['QR Code', m.qr?.token && <QRCodeCanvas value={paymentLink(false, m.qr.token)} size={128} includeMargin />],
  ]
  return <Modal isOpen title="Machine Details" className="demo-project-create machine-details" onClose={close}>
    <table aria-label="Machine details"><tbody>{rows.map(([label, value]) =>
      <tr key={label}><th scope="row">{label}</th><td>{value === '' || value == null ? '—' : value}</td></tr>
    )}</tbody></table>
    <div className="demo-actions demo-modal-actions">{children}</div>
  </Modal>
}

function MachineList({ projectId, unassigned = false, readOnly = false, clientId }) {
  const qrFigure = useRef(null)
  const { data, now } = useDemo()
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState(null)
  const [qrId, setQrId] = useState('')
  const [archive, setArchive] = useState(null)
  const [assignment, setAssignment] = useState(null)
  const [viewId, setViewId] = useState(null)
  const [addShortcut, closeShortcut] = useAddShortcut(!unassigned)
  const project = row => projectFor(data, row.projectId)
  const clientName = clientId ? clientDirectory(data).find(row => row.id === clientId)?.name : null
  const scope = data.devices.filter(row => row.status !== 'Archived' &&
    (projectId ? row.projectId === projectId : unassigned ? !project(row) : true) &&
    (!clientName || project(row)?.client === clientName))
  const assignedAmount = currency('Assigned amount', row => effective(row, project(row), 'amount') ?? 0, data.settings.currency)
  const columns = [
    col('Sr no', row => scope.indexOf(row) + 1), col('Machine ID', 'deviceId'),
    statusCol('Status', row => row.manualMaintenance || openMaintenance(data, row.id)
      ? 'Maintenance' : row.status === 'Active' ? 'Ready' : row.status),
    assignedAmount, col('Assigned client', row => project(row)?.client), col('Project name', row => project(row)?.name),
  ]
  const searchable = [columns[1], ...(!unassigned ? [columns[4], columns[5], col('Machine name', 'name')] : [])]
  const rows = searchRows(scope, searchable, search)
  const qrRecord = data.devices.find(row => row.id === qrId)
  const viewed = scope.find(row => row.id === viewId)
  const title = unassigned ? 'Unassigned Machines' : 'Machines'
  const content = <>
    <SearchBox label={unassigned ? 'Search by machine ID' : 'Search machines'}
      placeholder={unassigned ? 'Search by Machine ID...' : 'Search machines by ID, Client, or Project...'} value={search} onChange={setSearch} />
    <RecordTable columns={unassigned ? [columns[0], columns[1], assignedAmount] : columns} rows={rows}
      summary={unassigned ? undefined : columns.map(column => column.label)}
      onView={unassigned ? undefined : row => setViewId(row.id)}
      actions={row => <>
        {!unassigned && <IconAction icon={QrCode} label={'Payment QR for ' + row.name} onClick={() => setQrId(row.id)} />}
        {!unassigned && !readOnly && <>
          <IconAction icon={Pencil} label={'Edit machine ' + row.deviceId} onClick={() => setEditor(row)} />
          <IconAction icon={Trash2} danger label={'Delete machine ' + row.deviceId} onClick={() => setArchive(row)} />
        </>}
        {unassigned && <IconAction icon={Tag} label={'Assign ? ' + row.name} onClick={() => setAssignment(row)} />}
      </>}
      empty={unassigned ? 'No unassigned machines match your search.' : 'No machines match your search.'} />
    {viewed && <MachineDetails machine={viewed} project={project(viewed)} status={columns[2].value(viewed)} close={() => setViewId(null)} />}
    {editor?.id ? <EntityEditor isProject={false} existing={editor} projectId={projectId} close={() => setEditor(null)} /> :
      (editor || addShortcut) && <RegisterMachine projectId={projectId} close={() => { setEditor(null); closeShortcut() }} />}
    {qrRecord && <Modal isOpen title={<span className="demo-sr-only">Machine QR code</span>}
      className="machine-qr-preview" onClose={() => setQrId('')}>
      <figure ref={qrFigure}>
        <QRCodeCanvas value={paymentLink(false, qrRecord.qr.token)} size={256} level="M" includeMargin />
        <figcaption>{qrRecord.deviceId}</figcaption>
      </figure>
      <div className="machine-qr-actions"><Btn primary onClick={() => {
        const canvas = qrFigure.current.querySelector('canvas')
        canvas.toBlob(blob => {
          if (blob) download(blob, (qrRecord.deviceId || qrRecord.id) + '-QR.png')
        }, 'image/png')
      }}><Download size={16} /> Download QR</Btn></div>
    </Modal>}
    {assignment && <AssignPcb machine={assignment} close={() => setAssignment(null)} />}
    {archive && <Confirm title="Delete this machine?" close={() => setArchive(null)}
      action={() => devices.update(archive.id, { status: 'Archived' })} success="Machine deleted">
      {archive.deviceId} will be removed from the machine list. Its transaction and activity history will be preserved.
    </Confirm>}
  </>
  function runMachineStatus(row) {
    run(() => devices.update(row.id, { status: row.status === 'Active' ? 'Inactive' : 'Active' }), 'Status updated')
  }
  const actions = !unassigned && !readOnly && <Btn primary onClick={() => setEditor({})}>Register Machine</Btn>
  return projectId ? <div className="demo-stack"><div className="demo-section-heading"><h3>Machines</h3>{actions}</div>{content}</div>
    : <Page className="demo-reference-page" title={title}
      description={unassigned ? 'Machines waiting to be linked to a project and client.' : 'Manage and configure your registered IoT machines.'}
      actions={actions}>{content}</Page>
}
const projectTabs = ['Overview', 'Amrut Sthambhs', 'Project QR', 'Transactions', 'Payment Settings', 'Shower Settings', 'Reports', 'Maintenance', 'Activity Logs']
const deviceTabs = ['Overview', 'Sthambh QR', 'Transactions', 'Payment Settings', 'Shower Settings', 'Shower Usage', 'Reports', 'Maintenance', 'Activity Logs']
const slug = (value) => value.toLowerCase().replaceAll(' ', '-')
export function EntityDetails({ isProject }) {
  const { id, tab } = useParams()
  const { data, now } = useDemo()
  const [edit, setEdit] = useState(false)
  const p = isProject ? data.projects.find(row => row.id === id) : null
  const device = !isProject ? data.devices.find(row => row.id === id) : null
  const record = p || device
  const project = p || projectFor(data, device?.projectId)
  const projectId = project?.id
  const deviceId = device?.id
  const tabs = isProject ? projectTabs : deviceTabs
  const selected = tabs.find(value => slug(value) === tab) || tabs[0]
  const base = isProject ? '/projects' : '/machines'
  if (!record) return <Page title="Record unavailable"><Link to={base}>Return to the listing</Link></Page>
  const columns = [...(isProject ? [...projectColumns(data), ...projectDetailFields] : deviceColumns(data, now)), col('Description', 'description')]
  const scope = { projectId, deviceId }
  const records = scopedDashboard(data, now, scope)
  const txRows = transactionRows(data, now).filter(row => row.projectId === projectId && (!deviceId || row.deviceId === deviceId))
  const sessions = sessionRows(data, now).filter(row => row.projectId === projectId && (!deviceId || row.deviceId === deviceId))
  const detailsExport = [
    ...columns.map(column => ({ section: 'Details', record: column.label, value: column.value(record) })),
    ...records.stats.map(([record, value]) => ({ section: 'Summary', record, value })),
    ...txRows.map(row => ({ section: 'Transaction', record: row.id, date: row.createdAt, value: row.amount, status: row.status })),
    ...sessions.map(row => ({ section: 'Shower session', record: row.id, date: row.createdAt, value: row.duration, status: row.state })),
  ]
  return <Page title={record.name} description={record.id + ' · ' + record.location} actions={<div className="demo-actions">
    <IconAction icon={Pencil} label={isProject ? 'Edit project' : 'Edit Sthambh'} onClick={() => setEdit(true)} />
    <ExportButtons title={record.name + ' details'} columns={[col('Section', 'section'), col('Record', 'record'), col('Value', 'value'),
      col('Status', 'status'), calendar('date', 'Date and time')]} rows={detailsExport}
      options={exportOptions(data, scope, [['Paid usage', paid(txRows).length], ['Revenue', revenue(txRows)]])} />
  </div>}>
    <div className="demo-tabs">{tabs.map(value => <Link key={value} aria-current={selected === value ? 'page' : undefined}
      className={'btn demo-button ' + (selected === value ? 'demo-primary' : 'btn-secondary')}
      to={base + '/' + id + (value === 'Overview' ? '' : '/' + slug(value))}>{value}</Link>)}</div>
    {selected === 'Overview' && <>
      <section className="demo-section"><h3>{isProject ? 'Project information' : 'Sthambh information'}</h3><Details columns={columns} row={record} />
        <Link to={base + '/' + id + '/' + (isProject ? 'project-qr' : 'sthambh-qr')}>Preview payment QR</Link></section>
      <SummaryCards stats={records.stats.filter(([label]) => ['Total Amrut Sthambhs', 'Online Devices', 'Offline Devices', 'Total Transactions',
        'Total Paid Usage Count', 'Completed Shower Sessions', 'Total Revenue (' + data.settings.currency + ')'].includes(label))} currency={data.settings.currency} />
      <TransactionPanel key="recent" {...scope} recent />
      <DashboardCharts data={data} records={records} />
    </>}
    {selected === 'Amrut Sthambhs' && <MachineList projectId={projectId} />}
    {(selected === 'Project QR' || selected === 'Sthambh QR') && <section className="demo-section"><QRPanel key={record.id} record={record} isProject={isProject} /></section>}
    {selected === 'Transactions' && <TransactionPanel key="full" {...scope} />}
    {selected === 'Payment Settings' && <ConfigurationPanel key="amount" field="amount" {...scope} />}
    {selected === 'Shower Settings' && <ConfigurationPanel key="duration" field="duration" {...scope} />}
    {selected === 'Shower Usage' && <section className="demo-stack"><div className="demo-section-heading"><h3>Shower sessions</h3>
      <ExportButtons title={record.name + ' shower sessions'} columns={sessionColumns(data)} rows={sessions} options={exportOptions(data, scope)} /></div>
      <RecordTable columns={sessionColumns(data)} rows={sessions} /></section>}
    {selected === 'Reports' && <ReportsPanel {...scope} />}
    {selected === 'Maintenance' && <MaintenancePanel {...scope} />}
    {selected === 'Activity Logs' && <ActivityPanel {...scope} />}
    {edit && <EntityEditor isProject={isProject} existing={record} close={() => setEdit(false)} />}
  </Page>
}
export function Management({ isProject, unassigned = false }) {
  const session = useOutletContext()
  const readOnly = session?.role === 'Client'
  return isProject ? <ProjectDirectory readOnly={readOnly} clientId={readOnly ? session.clientId : null} /> :
    <MachineList key={String(unassigned)} unassigned={unassigned} readOnly={readOnly} clientId={readOnly ? session.clientId : null} />
}
