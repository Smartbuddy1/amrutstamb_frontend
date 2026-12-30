import { useState } from 'react'
import { Printer } from 'lucide-react'
import { Btn, ExportButtons, Filter, Page, RecordTable, ScopeFilters, calendar, col, currency, exportOptions, opts, projectCol, qrTypes, run, statusCol, toRows, useFilters, visibleTableColumns } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { deviceFor, matches, nameOf, paid, revenue } from '../services/selectors.js'
import { group, sessionRows } from '../services/reports.js'
import { printDocument } from '../utils/exportUtils.js'
import { useOutletContext } from 'react-router-dom'
import { activityColumns } from './Configuration.jsx'
import { sessionColumns, SummaryCards } from './Dashboard.jsx'
import { monitorColumns, monitoringRows } from './Monitoring.jsx'
import { maintenanceColumns } from './Operations.jsx'
import { transactionColumns, transactionRows } from './Transactions.jsx'

const periods = { Daily: 'Today', Weekly: 'This Week', Monthly: 'This Month', Yearly: 'This Year', Custom: 'Custom Date Range' }
const reportNames = [
  'Daily Transaction Report', 'Weekly Transaction Report', 'Monthly Transaction Report', 'Yearly Transaction Report',
  'Custom Date Range Report', 'Project-wise Report', 'Sthambh-wise Report', 'Revenue Report', 'Shower Usage Report',
  'Project QR Report', 'Individual QR Report', 'Successful Payment Report', 'Failed Payment Report', 'Refund Report',
  'Device Activity Report', 'Device Downtime Report', 'Maintenance Report', 'Configuration History Report',
]
function dataset(data, now, filters) {
  const report = filters.report
  const matched = row => matches(row, filters)
  if (report === 'Shower Usage Report') {
    const rows = sessionRows(data, now).filter(matched)
    return { rows, columns: sessionColumns(data), totals: [['Completed sessions', rows.filter(item => item.state === 'Completed').length]] }
  }
  if (report === 'Device Activity Report' || report === 'Device Downtime Report') {
    const downtime = report === 'Device Downtime Report'
    const rows = monitoringRows(data, now).filter(row => matched({ ...row, deviceId: row.id, createdAt: row.heartbeat }) &&
      (!downtime || row.connection === 'Offline')).map(row => ({
      ...row, minutesOffline: row.connection === 'Offline' ? Math.max(0, Math.floor((now - Date.parse(row.heartbeat)) / 60000)) : 0,
    }))
    return { rows, columns: [...monitorColumns(data), ...(downtime ? [col('Minutes since last heartbeat', 'minutesOffline')] : [])] }
  }
  if (report === 'Maintenance Report') return { rows: data.maintenance.filter(matched), columns: maintenanceColumns(data) }
  if (report === 'Configuration History Report') return { rows: data.activity.filter(row => row.field && matched(row)), columns: activityColumns(data) }
  if (['Project QR Report', 'Individual QR Report'].includes(report)) {
    const qrType = report === 'Project QR Report' ? 'Project QR' : 'Sthambh QR'
    const rows = data.scans.filter(row => row.qrType === qrType && matched(row))
    const attempts = data.transactions.filter(row => row.qrType === qrType && matched(row))
    return { rows, columns: [col('Scan ID', 'id'), projectCol(data), col('Amrut Sthambh', row => nameOf(deviceFor(data, row.deviceId))),
      col('QR owner ID', 'qrOwnerId'), col('QR type', 'qrType'), calendar('createdAt', 'Scanned at')],
    totals: [['QR scans', rows.length], ['Payment attempts', attempts.length], ['Successful payments', paid(attempts).length], ['Revenue', revenue(attempts)]] }
  }
  const payment = { 'Successful Payment Report': 'Successful', 'Failed Payment Report': 'Failed', 'Refund Report': 'Refunded' }[report]
  const rows = transactionRows(data, now).filter(row => matched(row) && (!payment || row.status === payment))
  const totals = [['Transactions', rows.length], ['Paid usage', paid(rows).length], ['Revenue (' + data.settings.currency + ')', revenue(rows)]]
  if (payment === 'Refunded') totals.push(['Refund amount', rows.reduce((sum, row) => sum + row.amount, 0)])
  const grouping = report === 'Project-wise Report' ? 'projectId' : report === 'Sthambh-wise Report' ? 'deviceId' : null
  if (grouping) return { totals,
    rows: group(rows, row => row[grouping]).map(({ label, items }) => ({
      id: label, projectId: items[0].projectId, deviceId: grouping === 'deviceId' ? label : '',
      transactions: items.length, usage: paid(items).length, revenue: revenue(items),
    })),
    columns: [projectCol(data), ...(grouping === 'deviceId' ? [col('Amrut Sthambh', row => nameOf(deviceFor(data, row.deviceId)))] : []),
      col('Transactions', 'transactions'), col('Paid usage', 'usage'), currency('Revenue', 'revenue', data.settings.currency)],
  }
  return { rows, columns: transactionColumns(data), totals }
}
export function ReportsPanel({ projectId, deviceId }) {
  const { data, now } = useDemo()
  const [form, change] = useFilters({ report: reportNames[0], period: 'Today' })
  const [preview, setPreview] = useState(null)
  const filters = { ...form, projectId: projectId || form.projectId, deviceId: deviceId || form.deviceId }
  const report = preview && dataset(data, now, preview)
  const clientLogo = useOutletContext()?.clientLogo
  const options = report && { ...exportOptions(data, preview, report.totals), clientLogo }
  const pdfColumns = report && visibleTableColumns(report.columns)
  return <div className="demo-stack">
    <div className="demo-section">
      <form className="demo-stack" onSubmit={event => { event.preventDefault(); setPreview(filters) }}>
        <div className="demo-filters">
          <Filter label="Report type" value={form.report} options={opts(reportNames)} onChange={value => {
            change('report', value); change('period', periods[value.split(' ')[0]] || '')
          }} />
          <ScopeFilters filters={filters} change={change} projects={!projectId} devices={!deviceId} />
          <Filter label="QR type" value={form.qrType} options={qrTypes} onChange={value => change('qrType', value)} />
        </div>
        <div><Btn primary type="submit">Generate report</Btn></div>
      </form>
    </div>
    {report && <section className="demo-stack">
      <div className="demo-section-heading"><div><h3>{preview.report}</h3><p>{options.filters || 'All records'}</p></div>
        <div className="demo-actions"><ExportButtons title={preview.report} columns={report.columns} rows={report.rows} options={options} />
          <Btn onClick={() => run(() => printDocument(preview.report, pdfColumns.map(column => column.label), toRows(pdfColumns, report.rows), options))}><Printer size={15} /> Print report</Btn></div>
      </div>
      {report.totals && <SummaryCards stats={report.totals} currency={data.settings.currency} />}
      <RecordTable key={preview.report} columns={report.columns} rows={report.rows} />
    </section>}
  </div>
}
export default function Reports() {
  return <Page title="Reports and Analytics" description="Generate filtered reports from the shared demo records."><ReportsPanel /></Page>
}
