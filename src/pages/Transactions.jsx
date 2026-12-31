import { useState } from 'react'
import Modal from '../components/Modal.jsx'
import { useOutletContext } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { Btn, Details, ExportButtons, Filter, Page, RecordTable, ScopeFilters, SearchBox, calendar, col,
  currency, exportOptions, opts, qrTypes, run, searchRows, statusCol, toRows, useFilters, visibleTableColumns } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { clientDirectory, deviceFor, matches, nameOf, projectFor, revenue, sessionState } from '../services/selectors.js'
import { exportToPDF, printDocument } from '../utils/exportUtils.js'

const dateAndTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
})
const visiblePaymentStatuses = ['Successful', 'Failed']

export function transactionColumns(data, expanded = true) {
  return [
    col('Transaction ID', 'id'), col('Project', row => nameOf(projectFor(data, row.projectId))),
    col('Machine ID', row => deviceFor(data, row.deviceId)?.deviceId),
    col('Amrut Sthambh', row => nameOf(deviceFor(data, row.deviceId))), col('QR type', 'qrType'),
    currency('Amount', 'amount', data.settings.currency), statusCol('Payment status', 'status'),
    calendar('createdAt', 'Transaction date and time'),
    ...(expanded ? [col('Duration (s)', 'duration'), statusCol('Activation status', row => row.showerStatus === 'Activation Failed' ? 'Activation Failed' :
      ['Running', 'Activated', 'Completed'].includes(row.showerStatus) ? 'Activated' : row.showerStatus),
    calendar('showerStart', 'Shower start'), calendar('showerEnd', 'Shower end'), statusCol('Session status', 'showerStatus'), statusCol('Refund status', 'refund')] : []),
  ]
}
export function transactionRows(data, now) {
  const sessions = new Map(data.sessions.map(row => [row.transactionId, row]))
  return data.transactions.map(row => {
    const session = sessions.get(row.id)
    const state = sessionState(session, now)
    const activated = ['Running', 'Activated', 'Completed'].includes(state)
    return { ...row, showerStatus: state, showerStart: activated ? session.startsAt : null,
      showerEnd: state === 'Completed' ? session.endsAt : null }
  })
}
export function TransactionPanel({ projectId, deviceId, recent = false, directory = false }) {
  const { data, now } = useDemo()
  const session = useOutletContext()
  const client = session?.role === 'Client' ? clientDirectory(data).find(row => row.id === session.clientId) : null
  const [filters, change] = useFilters()
  const [selected, setSelected] = useState(null)
  const [receipt, setReceipt] = useState(false)
  const active = { ...filters, projectId: projectId || filters.projectId, deviceId: deviceId || filters.deviceId }
  const columns = transactionColumns(data, !recent)
  const tableColumns = columns.map(column => column.label === 'Transaction date and time'
    ? { ...column, label: 'Date & Time', display: date => date && Number.isFinite(+date) ? dateAndTime.format(date) : '—' }
    : column)
  const full = transactionColumns(data)
  const records = transactionRows(data, now).filter(row => visiblePaymentStatuses.includes(row.status))
  const searchColumns = directory ? [...columns, col('Client', row => projectFor(data, row.projectId)?.client)] : columns
  const clientProjectIds = client ? data.projects.filter(project => project.client === client.name).map(project => project.id) : null
  const clientDeviceIds = client ? data.devices.filter(device => clientProjectIds.includes(device.projectId)).map(device => device.id) : null
  const filtered = searchRows(records.filter(row => matches(row, active) &&
    (!clientDeviceIds || clientDeviceIds.includes(row.deviceId))), searchColumns, filters.query || '')
  const rows = recent ? filtered.slice(0, 5) : filtered
  const record = records.find(row => row.id === selected)
  function downloadReceipt(row) {
    const values = full.map(column => [column.label, column.value(row)])
    return exportToPDF('Demo receipt ' + row.id, ['Field', 'Value'], values, { project: nameOf(projectFor(data, row.projectId)), clientLogo: client?.logo, expectClientLogo: !!client })
  }
  const options = exportOptions(data, active, [['Revenue (' + data.settings.currency + ')', revenue(filtered)]])
  const summary = directory ? ['Transaction ID', 'Machine ID', 'Project', 'Amount', 'Date & Time', 'Payment status']
    : ['Transaction ID', 'Amrut Sthambh', 'Amount', 'Payment status', 'Date & Time']
  const pdfColumns = visibleTableColumns(tableColumns, summary)
  const exports = !recent && <ExportButtons title="Transactions" columns={pdfColumns} pdfColumns={pdfColumns} rows={filtered} options={options} excelFirst={directory} />
  const content = <>
    {!directory && <div className="demo-section-heading"><h3>{recent ? 'Recent transactions' : 'Transaction records'}</h3>{exports}</div>}
    {directory ? <SearchBox label="Search transactions" placeholder="Search by Machine ID, Client, or Project…"
      value={filters.query || ''} onChange={value => change('query', value)} /> : !recent && <div className="demo-filters">
      <SearchBox value={filters.query || ''} onChange={value => change('query', value)} />
      <ScopeFilters filters={active} change={change} projects={!projectId} devices={!deviceId} />
      <Filter label="QR type" value={filters.qrType} onChange={value => change('qrType', value)} options={qrTypes} />
      <Filter label="Payment status" value={filters.status} onChange={value => change('status', value)} options={[['', 'All statuses'], ...opts(visiblePaymentStatuses)]} />
    </div>}
    <RecordTable columns={tableColumns} rows={rows} viewColumn="Transaction ID"
      summary={summary}
      onView={row => { setSelected(row.id); setReceipt(false) }} />
    {record && <Modal isOpen title={receipt ? 'Demo receipt · ' + record.id : 'Transaction · ' + record.id} onClose={() => setSelected(null)}>
      {receipt && <p className="demo-note">Demonstration payment receipt</p>}
      <Details columns={full} row={record} />
      <div className="demo-actions demo-modal-actions">
        {!receipt && <Btn onClick={() => setReceipt(true)}>View receipt</Btn>}
        <Btn primary onClick={() => run(() => downloadReceipt(record))}>Download receipt</Btn>
      </div>
    </Modal>}
  </>
  return directory ? <Page className="demo-reference-page demo-transactions-page" title="Transaction Logs"
    description="View and monitor all machine payments." actions={<div className="demo-actions">
      <Btn onClick={() => run(() => printDocument('Transaction Logs', pdfColumns.map(column => column.label), toRows(pdfColumns, filtered), { ...options, clientLogo: client?.logo, expectClientLogo: !!client }))}>
        <Printer size={17} /> Print
      </Btn>{exports}
    </div>}>{content}</Page> : <div className="demo-stack">{content}</div>
}
export default function Transactions() {
  return <TransactionPanel directory />
}

