import { useState } from 'react'
import { Grid2X2, List, RefreshCw } from 'lucide-react'
import Modal from '../components/Modal.jsx'
import { Badge, Btn, Details, ExportButtons, Filter, Page, RecordTable, ScopeFilters, SearchBox,
  calendar, col, currency, exportOptions, opts, projectCol, run, searchRows, statusCol, useFilters, visibleTableColumns } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { devices, payments } from '../services/demo.js'
import { activeSession, availability, effective, projectFor, remaining, sessionState } from '../services/selectors.js'

export function monitoringRows(data, now) {
  return data.devices.map(row => {
    const session = activeSession(data, row.id, now)
    const project = projectFor(data, row.projectId)
    const state = availability(data, row, now)
    const shower = ['Activated', 'Running'].includes(sessionState(session, now)) ? 'Running' : 'Off'
    return { ...row, state, shower, sessionId: session?.id, remaining: session ? remaining(session, now) : 0,
      currentAmount: effective(row, project, 'amount'), currentDuration: effective(row, project, 'duration'),
      lastPayment: data.transactions.find(item => item.deviceId === row.id)?.createdAt,
      health: state === 'Maintenance' ? 'Maintenance' : row.connection === 'Offline' ? 'Offline' : 'Healthy' }
  })
}
export function monitorColumns(data, full = true) {
  return [projectCol(data), col('Amrut Sthambh', 'name'), col('Device ID', 'deviceId'),
    ...(full ? [col('Location', 'location')] : []), statusCol('Connection', 'connection'), statusCol('Availability', 'state'),
    statusCol('Shower', 'shower'), ...(full ? [col('Current session', 'sessionId'), col('Remaining (s)', 'remaining'),
      currency('Payment amount', 'currentAmount', data.settings.currency), col('Configured duration (s)', 'currentDuration'),
      calendar('heartbeat', 'Last heartbeat'), calendar('lastPayment', 'Last transaction'), statusCol('Device health', 'health')] : [])]
}
export default function Monitoring() {
  const { data, now } = useDemo()
  const [filters, change] = useFilters()
  const [view, setView] = useState('Table')
  const [record, setRecord] = useState(null)
  const columns = monitorColumns(data)
  const summary = ['Amrut Sthambh', 'Project', 'Device ID', 'Connection', 'Availability']
  const all = monitoringRows(data, now)
  const rows = searchRows(all.filter(row => (!filters.projectId || row.projectId === filters.projectId) &&
    (!filters.deviceId || row.id === filters.deviceId) && (!filters.status || row.state === filters.status) &&
    (!filters.connection || row.connection === filters.connection)), columns, filters.query || '')
  const selected = all.find(row => row.id === record)
  return <Page title="Live Device Monitoring" description="Simulated connectivity, device health, and live demo countdowns."
    actions={<div className="demo-actions"><Btn onClick={() => run(() => payments.reconcile(), 'Demo device statuses refreshed')}><RefreshCw size={15} /> Refresh</Btn>
      <ExportButtons title="Device monitoring" columns={columns} pdfColumns={visibleTableColumns(columns, summary)} rows={rows} options={exportOptions(data, filters)} /></div>}>
    <div className="demo-filters">
      <SearchBox label="Search devices" value={filters.query || ''} onChange={value => change('query', value)} />
      <ScopeFilters filters={filters} change={change} dates={false} />
      <Filter label="Connection" value={filters.connection} onChange={value => change('connection', value)} options={[['', 'All connections'], ...opts(['Online', 'Offline'])]} />
      <Filter label="Availability" value={filters.status} onChange={value => change('status', value)}
        options={[['', 'All statuses'], ...opts(['Available', 'Busy', 'Floor Cleaning', 'Offline', 'Maintenance', 'Inactive', 'Payment Disabled'])]} />
    </div>
    <div className="demo-actions"><Btn primary={view === 'Table'} aria-pressed={view === 'Table'} onClick={() => setView('Table')}><List size={15} /> Table</Btn>
      <Btn primary={view === 'Grid'} aria-pressed={view === 'Grid'} onClick={() => setView('Grid')}><Grid2X2 size={15} /> Grid</Btn></div>
    {view === 'Table' ? <RecordTable columns={columns} rows={rows}
      summary={summary}
      onView={row => setRecord(row.id)} />
      : rows.length ? <div className="demo-card-grid">{rows.map(row => <article className="demo-section demo-stack" key={row.id}>
        <div className="demo-section-heading"><h3>{row.name}</h3><Badge value={row.state} /></div>
        <Details columns={columns.filter(column => ['Project', 'Device ID', 'Connection', 'Shower', 'Remaining (s)', 'Last heartbeat'].includes(column.label))} row={row} />
        <Btn onClick={() => setRecord(row.id)}>Device details</Btn>
      </article>)}</div> : <p className="demo-empty">No devices match the selected filters.</p>}
    {selected && <Modal isOpen title={selected.name + ' · Device details'} onClose={() => setRecord(null)}>
      <Details columns={columns} row={selected} />
      <div className="demo-actions demo-modal-actions"><Btn onClick={() => run(() => devices.simulate(selected.id), 'Demo connection updated')}>
        Simulate {selected.connection === 'Online' ? 'offline' : 'online'}</Btn></div>
    </Modal>}
  </Page>
}

