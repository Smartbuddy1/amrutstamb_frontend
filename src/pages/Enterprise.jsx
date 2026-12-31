import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Activity, Download, Filter as FilterIcon, IndianRupee, Printer } from 'lucide-react'
import { Btn, ExportButtons, Field, Filter, Page, RecordTable, calendar, col, currency, run, toRows, visibleTableColumns } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { clientDirectory, clientKey, dateKey, deviceFor, nameOf, paid, projectFor, revenue } from '../services/selectors.js'
import { financialYearBounds, group, sessionRows, series } from '../services/reports.js'
import { exportToPDF, printDocument } from '../utils/exportUtils.js'
import { PaymentModeChart } from './Dashboard.jsx'

const tabs = [
  ['revenue', 'Revenue Report', IndianRupee],
  ['usage', 'Footfall (Usage) Report', Activity],
]
const initial = { client: '', machine: '', mode: 'year', year: '0', from: '', to: '' }
function useReportFilters() {
  const [filters, setFilters] = useState(initial)
  return [filters, (key, value) => setFilters(current => ({ ...current, [key]: value, ...(key === 'client' ? { machine: '' } : {}) }))]
}
function EnterpriseFilters({ data, filters, change, apply, requireClient = false, lockedClientName = '' }) {
  const clients = clientDirectory(data)
  const machines = data.devices.filter(device => !!projectFor(data, device.projectId) && (!filters.client ||
    clientKey(projectFor(data, device.projectId)?.client) === filters.client))
  const periodType = <fieldset><legend>Filter Type</legend><div className="demo-actions">
    <label><input type="radio" name="report-period" checked={filters.mode === 'year'} onChange={() => change('mode', 'year')} /> Financial Year</label>
    <label><input type="radio" name="report-period" checked={filters.mode === 'range'} onChange={() => change('mode', 'range')} /> Date Range</label>
  </div></fieldset>
  const periodValue = filters.mode === 'year' ? <Filter label="Financial Year" value={filters.year} onChange={value => change('year', value)}
    options={[[ '0', 'Current FY (Apr-Mar)' ], ['1', 'Previous FY (Apr-Mar)'], ['2', 'Two financial years ago']]} /> :
    <div className="demo-form-grid">
      <Field label="From" type="date" required value={filters.from} max={filters.to || undefined} onChange={event => change('from', event.target.value)} />
      <Field label="To" type="date" required value={filters.to} min={filters.from || undefined} onChange={event => change('to', event.target.value)} />
    </div>
  return <form className="demo-section demo-enterprise-filters" onSubmit={event => { event.preventDefault(); apply?.() }}>
    {requireClient && <div className="demo-enterprise-period">{periodType}</div>}
    <div className={requireClient ? 'demo-enterprise-period' : 'demo-form-grid'}>
      {lockedClientName
        ? <Field label="Client Name" value={lockedClientName} readOnly />
        : <Filter label="Client Name" value={filters.client} onChange={value => change('client', value)}
          options={[[ '', requireClient ? 'Select Client' : 'All Clients'], ...clients.map(row => [clientKey(row.name), row.name])]} />}
      <Filter label="Machine ID" value={filters.machine} onChange={value => change('machine', value)}
        options={[[ '', 'All Machines' ], ...machines.map(row => [row.id, row.deviceId])]} />
      {requireClient && periodValue}
    </div>
    {!requireClient && <div className="demo-enterprise-period">
      {periodType}{periodValue}<Btn primary type="submit"><FilterIcon size={17} /> Apply Filter</Btn>
    </div>}
    {requireClient && <div className="demo-actions demo-analytics-filter-actions">
      <Btn primary type="submit"><FilterIcon size={17} /> Apply Filter</Btn>
    </div>}
  </form>
}

function matchesScope(data, now, filters, row) {
  if (filters.client && clientKey(projectFor(data, row.projectId)?.client) !== filters.client) return false
  if (filters.machine && filters.machine !== row.deviceId) return false
  const date = dateKey(row.createdAt)
  const [from, to] = filters.mode === 'year' ? financialYearBounds(now, Number(filters.year)) : [filters.from, filters.to]
  return (!from || date >= from) && (!to || date <= to)
}
function reportOptions(data, now, filters) {
  const client = clientDirectory(data).find(item => clientKey(item.name) === filters.client)
  const machine = deviceFor(data, filters.machine)
  const [from, to] = filters.mode === 'year' ? financialYearBounds(now, Number(filters.year)) : [filters.from, filters.to]
  return { clientLogo: client?.logo, expectClientLogo: !!filters.client, filters: [client?.name, machine?.deviceId, (from || to) && ((from || 'Any date') + ' to ' + (to || 'Any date'))].filter(Boolean).join(' · ') }
}
function groupedDaily(rows, summarize) {
  return group(rows, row => dateKey(row.createdAt) + '/' + row.deviceId).map(({ label, items }) => ({
    id: label, day: label.split('/')[0], deviceId: items[0].deviceId, ...summarize(items),
  })).sort((left, right) => right.day.localeCompare(left.day))
}
function getReport(data, now, filters, kind) {
  const scoped = row => matchesScope(data, now, filters, row)
  const machine = col('Machine ID', row => deviceFor(data, row.deviceId)?.deviceId)
  if (kind === 'usage') return {
    columns: [col('Date', 'day'), machine, col('Completed sessions', 'sessions'), col('Shower duration (s)', 'duration')],
    rows: groupedDaily(sessionRows(data, now).filter(row => row.state === 'Completed' && scoped(row)), items => ({
      sessions: items.length, duration: items.reduce((sum, row) => sum + row.duration, 0),
    })),
  }
  return {
    columns: [col('Date', 'day'), machine, col('Total transactions', 'count'), currency('Total revenue', 'revenue', data.settings.currency)],
    rows: groupedDaily(data.transactions.filter(scoped), items => ({ count: items.length, revenue: revenue(items) })),
  }
}

export function EnterpriseReports() {
  const { data, now } = useDemo()
  const session = useOutletContext()
  const lockedClient = session?.role === 'Client'
    ? clientDirectory(data).find(row => row.id === session.clientId) : null
  const [kind, setKind] = useState('revenue')
  const [filters, change] = useReportFilters()
  const [applied, setApplied] = useState(initial)
  const reportFilters = lockedClient ? { ...filters, client: clientKey(lockedClient.name) } : filters
  const reportApplied = lockedClient ? { ...applied, client: clientKey(lockedClient.name) } : applied
  const { columns, rows } = getReport(data, now, reportApplied, kind)
  const title = tabs.find(([id]) => id === kind)[1]
  const options = { ...reportOptions(data, now, reportApplied) }
  const pdfColumns = visibleTableColumns(columns)
  const print = () => run(() => printDocument(title, pdfColumns.map(column => column.label), toRows(pdfColumns, rows), options))
  return <Page className="demo-reference-page" title="Enterprise Reports" description="Generate and export detailed analytics."
    actions={<div className="demo-actions"><Btn onClick={print}><Printer size={17} /> Print</Btn>
      <ExportButtons title={title} columns={columns} pdfColumns={pdfColumns} rows={rows} options={options} excelFirst /></div>}>
    <nav className="demo-reference-tabs" aria-label="Reports">
      {tabs.map(([id, label, Icon]) => <button type="button" key={id} aria-pressed={kind === id}
        className={kind === id ? 'is-current' : ''} onClick={() => setKind(id)}><Icon size={20} /> {label}</button>)}
    </nav>
    <EnterpriseFilters data={data} filters={reportFilters} change={change} apply={() => setApplied(reportFilters)} lockedClientName={lockedClient?.name} />
    <RecordTable key={kind} columns={columns} rows={rows} />
  </Page>
}

export function Analytics() {
  const { data, now } = useDemo()
  const session = useOutletContext()
  const lockedClient = session?.role === 'Client'
    ? clientDirectory(data).find(row => row.id === session.clientId) : null
  const [filters, change] = useReportFilters()
  const [applied, setApplied] = useState(initial)
  const analyticsFilters = lockedClient ? { ...filters, client: clientKey(lockedClient.name) } : filters
  const analyticsApplied = lockedClient ? { ...applied, client: clientKey(lockedClient.name) } : applied
  const transactions = analyticsApplied.client
    ? data.transactions.filter(row => matchesScope(data, now, analyticsApplied, row)) : []
  const range = analyticsApplied.mode === 'range'
  const monthKey = value => range ? dateKey(value).slice(0, 7) : Number(dateKey(value).slice(5, 7)) - 1
  const months = range
    ? [...new Set(transactions.map(row => monthKey(row.createdAt)))].sort().map(key => ({
      key, name: new Date(key + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
    }))
    : ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']
      .map((name, index) => ({ key: (index + 3) % 12, name }))
  const modes = [
    { key: 'Coin Acceptor', label: 'Coin' },
    { key: 'UPI (QR Code)', label: 'UPI' },
    { key: 'Free (Button)', label: 'Free' },
  ]
  const knownModes = new Set(modes.map(mode => mode.key))
  const monthly = (rows, metric, mode) => {
    const values = new Map()
    for (const row of rows) {
      const month = monthKey(row.createdAt)
      const paymentMode = row.paymentMode
      if ((knownModes.has(paymentMode) ? paymentMode : null) !== mode) continue
      values.set(month, (values.get(month) || 0) + metric(row))
    }
    return months.map(({ key, name }) => ({ name, value: values.get(key) || 0 }))
  }
  const unknown = paid(transactions).some(row => !knownModes.has(row.paymentMode))
  if (unknown) modes.push({ key: null, label: 'Unknown' })
  const revenueSeries = modes.filter(mode => mode.key !== 'Free (Button)').map(mode => ({
    name: mode.label + ' Amount (₹)', data: monthly(transactions, row => row.status === 'Successful' ? row.amount : 0, mode.key),
  }))
  const usageRows = paid(transactions)
  const usageSeries = modes.map(mode => ({
    name: mode.label + ' Usage', data: monthly(usageRows, () => 1, mode.key),
  }))
  const options = { ...reportOptions(data, now, analyticsApplied) }
  const headers = ['Month', ...revenueSeries.map(item => item.name), ...usageSeries.map(item => item.name)]
  const rows = !transactions.length ? [] : revenueSeries[0].data.map((row, index) => [row.name,
    ...revenueSeries.map(item => item.data[index].value), ...usageSeries.map(item => item.data[index].value)])
  return <Page className="demo-reference-page" title="Graphical Analytics"
    actions={<div className="demo-actions">
      <Btn disabled={!rows.length} onClick={() => run(() => printDocument('Graphical Analytics', headers, rows, options))}><Printer size={17} /> Print</Btn>
      <Btn className="demo-export-pdf" disabled={!rows.length} onClick={() => run(() => exportToPDF('Graphical Analytics', headers, rows, options))}>
        <Download size={17} /> PDF
      </Btn>
    </div>}>
    <EnterpriseFilters data={data} filters={analyticsFilters} change={change} apply={() => setApplied(analyticsFilters)} requireClient lockedClientName={lockedClient?.name} />
    {!analyticsApplied.client ? <div className="demo-section demo-analytics-empty">Please select a Client to view the analytics.</div> :
      !rows.length ? <p className="demo-empty" role="status">No records match the selected filters.</p> :
      <div className="demo-chart-grid analytics-chart-grid">
        <PaymentModeChart title={range ? 'Transaction Revenue (₹)' : 'Yearly Transaction Revenue (₹)'} series={revenueSeries} currency={data.settings.currency} />
        <PaymentModeChart title={range ? 'Usage Count' : 'Yearly Usage Count'} series={usageSeries} />
      </div>}
  </Page>
}
