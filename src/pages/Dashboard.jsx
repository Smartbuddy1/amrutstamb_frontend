import { useId } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'
import { Link, useOutletContext } from 'react-router-dom'
import { Activity, ArrowRight, BarChart3, CircleCheck, CirclePlus, CircleX, ClipboardList, Clock3, Droplets,
  Folder, FolderPlus, Monitor, QrCode, ScanLine, Tag, UserRoundPlus, Users, Wallet, Wifi, WifiOff, Wrench } from 'lucide-react'
import { Badge, Page, calendar, col, statusCol } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { clientDirectory, deviceFor, dateKey, money, nameOf, openMaintenance, paid, projectFor, revenue } from '../services/selectors.js'
import { overviewCharts, scopedDashboard, series, weekKey } from '../services/reports.js'

const seriesColors = ['#3b82f6', '#8b5cf6', '#0d9488']
const tooltipStyle = { background: 'var(--demo-panel)', color: 'var(--text-primary)', border: '1px solid var(--demo-line)', borderRadius: 10 }
const tooltipTextStyle = { color: 'var(--text-primary)' }
export function Chart({ title, data, line = false, axis = 'Count' }) {
  const label = useId()
  const Graph = line ? LineChart : BarChart
  return <section className="demo-section demo-chart" aria-labelledby={label}><h3 id={label}>{title}</h3>
    {data.length ? <><div className="demo-graph" aria-hidden="true"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <Graph data={data} margin={{ top: 12, right: 5, left: -18, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border-color)" strokeDasharray="3 3" />
        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} tickLine={false} minTickGap={18} />
        <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} tickLine={false} allowDecimals={axis !== 'Count'} />
        <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipTextStyle} labelStyle={tooltipTextStyle}
          cursor={line ? { stroke: 'var(--demo-line)' } : { fill: 'var(--table-hover)' }} />
        {line ? <Line isAnimationActive={false} dataKey="value" name={axis} stroke={seriesColors[0]} strokeWidth={2} dot={false} />
          : <Bar isAnimationActive={false} dataKey="value" name={axis} fill={seriesColors[0]} radius={[5, 5, 0, 0]} />}
      </Graph>
    </ResponsiveContainer></div>
    <details className="demo-chart-values"><summary>{axis} by category</summary><dl>
      {data.map(point => <div key={point.name}><dt>{point.name}</dt><dd>{point.value}</dd></div>)}</dl></details></>
      : <p className="demo-empty">No activity for the selected filters.</p>}
  </section>
}
export function PaymentModeChart({ title, series, currency }) {
  const label = useId()
  const data = series[0].data.map((point, index) => ({
    name: point.name, ...Object.fromEntries(series.map(item => [item.name, item.data[index].value])),
  }))
  const colors = ['#3b82f6', '#10b981', '#f59e0b']
  return <section className="demo-section demo-chart" aria-labelledby={label}><h3 id={label}>{title}</h3>
    <div className="demo-graph" aria-hidden="true"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={data} margin={{ top: 12, right: 12, left: -10, bottom: 6 }} barGap={6}>
        <CartesianGrid vertical={false} stroke="var(--border-color)" strokeDasharray="3 3" />
        <XAxis dataKey="name" tick={{ fontSize: 14, fill: 'var(--text-secondary)' }} tickLine={false} />
        <YAxis tick={{ fontSize: 14, fill: 'var(--text-secondary)' }} tickLine={false} allowDecimals={title.includes('Revenue')} />
        <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipTextStyle} labelStyle={tooltipTextStyle}
          formatter={(value, name) => [title.includes('Revenue') ? new Intl.NumberFormat('en-IN', {
            style: 'currency', currency: currency || 'INR', maximumFractionDigits: 2,
          }).format(value) : value, name]} />
        <Legend wrapperStyle={{ paddingTop: 14 }} />
        {series.map((item, index) => <Bar key={item.name} dataKey={item.name} fill={colors[index]} radius={[5, 5, 0, 0]} />)}
      </BarChart>
    </ResponsiveContainer></div>
  </section>
}
export const sessionColumns = (data) => [col('Session ID', 'id'), col('Transaction ID', 'transactionId'),
  col('Project', row => nameOf(projectFor(data, row.projectId))), col('Amrut Sthambh', row => nameOf(deviceFor(data, row.deviceId))),
  col('Duration (s)', 'duration'), statusCol('Session status', 'state'), calendar('start', 'Started'), calendar('end', 'Ended')]
const metricStyles = [
  [Folder, 'blue', ['Total Projects', 'Active Projects', 'Inactive Projects']],
  [Droplets, 'violet', ['Total Amrut Sthambhs', 'Active Amrut Sthambhs', 'Total Paid Usage Count', "Today's Paid Usage Count"]],
  [ClipboardList, 'amber', ['Total Transactions', "Today's Transactions", 'Total Payment Attempts']],
  [Wallet, 'green', ['Total Revenue', "Today's Revenue", 'Refund amount']],
  [Wifi, 'green', ['Online Devices']],
  [WifiOff, 'red', ['Offline Devices']],
  [Clock3, 'amber', ['Pending Transactions', 'Currently Running Showers']],
  [CircleCheck, 'green', ['Successful Transactions', 'Completed Shower Sessions']],
  [CircleX, 'red', ['Failed Transactions']],
  [Wrench, 'amber', ['Devices Under Maintenance']],
  [QrCode, 'violet', ['Total Project QR Codes', 'Total Sthambh QR Codes']],
  [ScanLine, 'blue', ['Total QR Scans']],
]
export function SummaryCards({ stats, currency: code }) {
  return <div className="demo-stat-grid">{stats.map(([label, value]) => {
    const name = label.replace(' (' + code + ')', '')
    const [Icon, tone] = metricStyles.find(([, , labels]) => labels.includes(name)) || [BarChart3, 'blue']
    return <article className={'demo-stat demo-stat-' + tone} key={label}>
      <div className="demo-stat-copy">
        <h3>{name}</h3><strong>{label.includes('Revenue') ? money(value, code) : value.toLocaleString('en-IN')}</strong>
      </div>
      <span className="demo-stat-icon" aria-hidden="true"><Icon /></span>
    </article>
  })}</div>
}
function OverviewMetrics({ data, records, now, isClient }) {
  const today = dateKey(now)
  const todayPayments = records.transactions.filter(row => dateKey(row.createdAt) === today)
  const success = paid(todayPayments).length
  const failed = todayPayments.filter(row => row.status === 'Failed').length
  const todaySessions = records.sessions.filter(row => row.start != null && dateKey(row.start) === today)
  const clientCount = clientDirectory(data).filter(row => row.status !== 'Archived').length
  const machines = records.devices.filter(device => device.status !== 'Archived')
  const unassigned = machines.filter(device => !projectFor(data, device.projectId)).length
  const activeProjects = records.projects.filter(project => project.status === 'Active').length
  const online = machines.filter(device => device.connection === 'Online').length
  const machineIds = new Set(machines.map(device => device.id))
  const maintenance = machines.filter(device => device.manualMaintenance || openMaintenance(data, device.id)).length
  const openRecords = data.maintenance.filter(row => machineIds.has(row.deviceId) && !['Closed', 'Resolved'].includes(row.status)).length
  const allCards = [
    ['Total Clients', clientCount, 'Client directory', Users, 'blue', '/users'],
    ['Total Projects', records.projects.length, activeProjects + ' active', FolderPlus, 'amber', '/projects', 'View projects'],
    ['Total Machines', machines.length, online + ' online', Monitor, 'violet', '/machines'],
    ['Unassigned Machines', unassigned, unassigned ? 'Awaiting assignment' : 'All assigned', Tag, 'orange', '/unassigned'],
    ['Machines Used (Today)', new Set(todaySessions.map(row => row.deviceId)).size,
      todaySessions.filter(row => row.state === 'Completed').length + ' completed', Activity, 'cyan'],
    ['Successful (Today)', success, todayPayments.length ? Math.round(success / todayPayments.length * 100) + '% success' : 'No payments today',
      CircleCheck, 'green', '/transactions'],
    ['Failed (Today)', failed, failed ? 'Needs review' : 'No failures', CircleX, 'red', '/transactions'],
    ['Maintenance', maintenance, openRecords + (openRecords === 1 ? ' open record' : ' open records'), Wrench, 'red', '/maintenance'],
  ]
  const cards = isClient ? allCards.filter(([label]) => !['Total Clients', 'Unassigned Machines'].includes(label)) : allCards
  return <div className="demo-stat-grid demo-stat-grid-headline">{cards.map(([label, value, hint, Icon, tone, to, action]) => {
    const content = <>
      <div className="demo-stat-copy">
        <h3>{label}</h3><strong>{value.toLocaleString(data.settings.dateFormat)}</strong>
        <span className="demo-stat-context">{hint}</span>
      </div>
      <span className="demo-stat-icon" aria-hidden="true"><Icon /></span>
    </>
    const className = 'demo-stat demo-stat-' + tone + (to ? ' demo-stat-link' : '')
    return to ? <Link className={className} key={label} to={to} aria-label={action || label + ' · ' + hint}>
      {content}
    </Link> : <article className={className} key={label}>{content}</article>
  })}</div>
}
export function projectSummary(data, transactions, projects) {
  return projects.map(project => {
    const rows = transactions.filter(row => row.projectId === project.id)
    return { id: project.id, name: project.name, transactions: rows.length, usage: paid(rows).length, revenue: revenue(rows) }
  }).sort((a, b) => b.revenue - a.revenue)
}
export function DashboardCharts({ data, records }) {
  const { transactions, sessions } = records
  const byProject = (row) => nameOf(projectFor(data, row.projectId))
  const byDevice = (row) => nameOf(deviceFor(data, row.deviceId))
  const day = (row) => dateKey(row.createdAt)
  const paidRows = paid(transactions)
  const revenueUnit = 'Revenue (' + data.settings.currency + ')'
  const charts = [
    ['Daily transaction analysis', series(transactions, day), true],
    ['Weekly transaction analysis', series(transactions, row => weekKey(row.createdAt))],
    ['Monthly transaction analysis', series(transactions, row => day(row).slice(0, 7))],
    ['Revenue trends', series(transactions, day, revenue), true, revenueUnit],
    ['Project-wise revenue', series(transactions, byProject, revenue), false, revenueUnit],
    ['Sthambh-wise revenue', series(transactions, byDevice, revenue), false, revenueUnit],
    ['Shower usage analysis', series(sessions.filter(row => row.state === 'Completed'), day), true],
    ['Payment success and failure', series(transactions, row => row.status)],
    ['Project QR usage', series(transactions.filter(row => row.qrType === 'Project QR'), byProject)],
    ['Peak usage hours', series(paidRows, row => String(new Date(row.createdAt).getHours()).padStart(2, '0') + ':00')],
    ['Daily paid usage', series(paidRows, day), true],
    ['Weekly paid usage', series(paidRows, row => weekKey(row.createdAt))],
    ['Monthly paid usage', series(paidRows, row => day(row).slice(0, 7))],
    ['Sthambh-wise paid usage', series(paidRows, byDevice)],
  ]
  return <div className="demo-chart-grid">{charts.map(([title, data, line, axis]) => <Chart key={title} title={title} data={data} line={line} axis={axis} />)}</div>
}
const quickActions = [
  ['Add Client', 'Register a new client profile', '/users?action=add', UserRoundPlus, 'green'],
  ['New Project', 'Create a project and set site defaults', '/projects?action=add', CirclePlus, 'blue'],
  ['Register Machine', 'Register a machine and assign a project', '/machines?action=add', Monitor, 'orange'],
]
function QuickActions() {
  return <section className="demo-stack" aria-labelledby="dashboard-quick-actions">
    <h2 className="demo-group-title" id="dashboard-quick-actions">Quick Actions</h2>
    <div className="demo-quick-actions">{quickActions.map(([title, description, to, Icon, color]) =>
      <Link key={to} to={to} aria-label={title} aria-describedby={'dashboard-action-' + color}
        className={'demo-section demo-quick-action demo-quick-action-' + color}>
        <span className="demo-quick-action-icon" aria-hidden="true"><Icon /></span>
        <span><strong>{title}</strong><small id={'dashboard-action-' + color}>{description}</small></span>
        <ArrowRight className="demo-quick-action-arrow" size={22} aria-hidden="true" />
      </Link>)}</div>
  </section>
}

const statusColors = { Active: '#10b981', Maintenance: '#f59e0b', Inactive: '#ef4444' }
const axisTick = { fill: 'var(--text-secondary)', fontSize: 12 }
function OverviewCharts({ data, now }) {
  const { dailyRevenue, machineStatus } = overviewCharts(data, now)
  const code = data.settings.currency
  const compactMoney = new Intl.NumberFormat('en-IN', { style: 'currency', currency: code, notation: 'compact', maximumFractionDigits: 1 })
  const currencySymbol = compactMoney.formatToParts(0).find(part => part.type === 'currency').value
  const formatter = new Intl.DateTimeFormat(data.settings.dateFormat, { day: 'numeric', month: 'short' })
  const days = dailyRevenue.map(row => ({ ...row, name: formatter.format(new Date(row.date + 'T00:00:00')) }))
  const total = machineStatus.reduce((count, item) => count + item.value, 0)
  const visibleStatuses = machineStatus.filter(row => row.value > 0)
  return <div className="demo-chart-grid demo-overview-charts">
    <section className="demo-section demo-overview-chart" aria-labelledby="dashboard-daily-revenue">
      <h2 id="dashboard-daily-revenue">7-Day Daily Revenue ({currencySymbol})</h2>
      <p>Combined UPI and Coin collections across all machines for the last 7 days.</p>
      <div className="demo-overview-graph" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={days} margin={{ top: 15, right: 6, left: 4, bottom: 6 }}>
            <CartesianGrid vertical={false} stroke="var(--demo-line)" strokeDasharray="4 4" />
            <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
            <YAxis tick={axisTick} tickFormatter={value => compactMoney.format(value)} tickLine={false} axisLine={false} width={54} />
            <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipTextStyle} labelStyle={tooltipTextStyle}
              cursor={{ fill: 'var(--table-hover)' }} formatter={value => money(value, code)} />
            <Bar dataKey="value" name="Total Revenue (UPI + Coin)" fill="#3b82f6" radius={[7, 7, 0, 0]} maxBarSize={48} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="demo-chart-values"><summary>Daily amounts</summary><dl>
        {days.map(({ date, name, value }) => <div key={date}><dt>{name}</dt><dd>{money(value, code)}</dd></div>)}
      </dl></details>
    </section>
    <section className="demo-section demo-overview-chart" aria-labelledby="dashboard-machine-status">
      <h2 id="dashboard-machine-status">Machine Status Distribution</h2>
      <p>Current operational status of all registered machines.</p>
      {total > 0 ? <>
        <div className="demo-overview-graph demo-status-graph">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart aria-hidden="true">
              <Pie data={visibleStatuses} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="84%"
                paddingAngle={visibleStatuses.length > 1 ? 4 : 0} stroke="none" isAnimationActive={false}>
                {visibleStatuses.map(row => <Cell key={row.name} fill={statusColors[row.name]} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipTextStyle} />
            </PieChart>
          </ResponsiveContainer>
          <div className="demo-status-total"><strong>{total.toLocaleString(data.settings.dateFormat)}</strong><span>Total Machines</span></div>
        </div>
        <dl className="demo-status-legend">{machineStatus.map(({ name, value }) =>
          <div key={name}><dt><span style={{ backgroundColor: statusColors[name] }} aria-hidden="true" />{name}</dt><dd>{value}</dd></div>)}</dl>
      </> : <p className="demo-empty">No machines have been registered.</p>}
    </section>
  </div>
}

function DashboardPanel({ id, title, destination, children }) {
  return <section className="demo-section demo-dashboard-panel" aria-labelledby={id}>
    <div className="demo-section-heading">
      <h2 id={id}>{title}</h2>
      {destination && <Link className="btn demo-button btn-secondary" to={destination} aria-label={'View all · ' + title}>View all</Link>}
    </div>
    {children}
  </section>
}

function DashboardFeed({ rows, label }) {
  if (!rows.length) return <p className="demo-empty">No entries to display.</p>
  return <ul className="demo-dashboard-feed" aria-label={label} tabIndex={0}>
    {rows.map(({ id, title, detail, side, timestamp, date, icon: Icon, tone }) => <li key={id}>
      <span className={'demo-feed-icon demo-feed-' + tone} aria-hidden="true"><Icon size={19} /></span>
      <div className="demo-feed-copy"><strong>{title}</strong><p>{detail}</p></div>
      <div className="demo-feed-meta">{side}<time dateTime={timestamp}>{date}</time></div>
    </li>)}
  </ul>
}

function DashboardDetails({ data, now, projects, transactions }) {
  const revenueGradient = useId().replace(/:/g, '')
  const { currency: code, dateFormat } = data.settings
  const day = new Intl.DateTimeFormat(dateFormat, { dateStyle: 'medium' })
  const time = new Intl.DateTimeFormat(dateFormat, { hour: 'numeric', minute: '2-digit' })
  const topProjects = [...projects].sort((a, b) => a.revenue - b.revenue).slice(0, 5)
  const recentRows = transactions.filter(row => row.status === 'Successful')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  const sevenDaysAgo = new Date(now)
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6)
  const freeTransactions = recentRows.filter(row => row.paymentMode === 'Free (Button)' &&
    row.status === 'Successful' && dateKey(row.createdAt) >= dateKey(sevenDaysAgo)).length
  const recentActivity = recentRows.slice(0, 8).map(row => {
    const device = deviceFor(data, row.deviceId)
    const positive = row.status === 'Successful'
    const refunded = row.status === 'Refunded'
    const paymentMode = row.paymentMode || 'UPI (QR Code)'
    const paymentLabel = paymentMode === 'Coin Acceptor' ? 'Coin' : paymentMode === 'Free (Button)' ? 'Free use' : 'UPI'
    return {
      id: row.id, title: device?.name || 'Machine payment',
      detail: nameOf(projectFor(data, row.projectId)) + ' · ' + paymentLabel,
      timestamp: row.createdAt,
      date: (dateKey(row.createdAt) === dateKey(now) ? time : day).format(new Date(row.createdAt)),
      icon: Wallet, tone: positive ? 'green' : 'blue',
      side: positive || refunded
        ? <strong className={positive ? 'demo-feed-credit' : undefined}>{positive ? '+' : '−'}{money(row.amount, code)}</strong>
        : <Badge value={row.status} />,
    }
  })
  return <div className="demo-section-grid demo-dashboard-details">
    <DashboardPanel id="dashboard-top-revenue" title="Top Revenue Projects">
      {topProjects.length ? <div className="demo-project-revenue-graph"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={topProjects} layout="vertical" barCategoryGap="4%" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
          <defs><linearGradient id={revenueGradient} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#28b6df" /><stop offset="100%" stopColor="#397df1" />
          </linearGradient></defs>
          <CartesianGrid horizontal vertical={false} stroke="var(--border-color)" strokeDasharray="3 4" />
          <XAxis type="number" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} tickLine={false}
            axisLine={{ stroke: 'var(--demo-line)' }} tickFormatter={value => Number(value).toLocaleString('en-IN')} />
          <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }}
            tickLine={false} axisLine={false} interval={0} reversed />
          <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipTextStyle} labelStyle={tooltipTextStyle}
            formatter={value => [money(value, code), 'Revenue']} />
          <Bar dataKey="revenue" fill={'url(#' + revenueGradient + ')'} radius={[0, 10, 10, 0]} barSize={30} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer></div> : <p className="demo-empty">No projects to display.</p>}
    </DashboardPanel>
    <DashboardPanel id="dashboard-recent-activity" title="Recent Activity" destination="/transactions">
      <p className="demo-free-usage-summary">Free transactions in the last 7 days: <strong>{freeTransactions}</strong></p>
      <DashboardFeed rows={recentActivity} label="Recent machine payments" />
    </DashboardPanel>
  </div>
}

export default function Dashboard({ session }) {
  session = useOutletContext()
  const { data, now } = useDemo()
  const isClient = session?.role === 'Client'
  const allRecords = scopedDashboard(data, now, {})
  const client = isClient ? clientDirectory(data).find(row => row.id === session.clientId) : null
  const clientProjects = new Set(data.projects.filter(row => row.status !== 'Archived' && row.client === client?.name).map(row => row.id))
  const clientDevices = new Set(data.devices.filter(row => row.status !== 'Archived' && clientProjects.has(row.projectId)).map(row => row.id))
  const isClientRecord = row => row.deviceId ? clientDevices.has(row.deviceId) : clientProjects.has(row.projectId)
  const records = isClient ? {
    ...allRecords,
    projects: allRecords.projects.filter(row => clientProjects.has(row.id)),
    devices: allRecords.devices.filter(row => clientDevices.has(row.id)),
    transactions: allRecords.transactions.filter(isClientRecord),
    sessions: allRecords.sessions.filter(isClientRecord),
    scans: allRecords.scans.filter(isClientRecord),
    alerts: allRecords.alerts.filter(isClientRecord),
  } : allRecords
  const dashboardData = isClient ? {
    ...data,
    projects: data.projects.filter(row => clientProjects.has(row.id)),
    devices: data.devices.filter(row => clientDevices.has(row.id)),
    transactions: records.transactions,
    sessions: data.sessions.filter(isClientRecord),
    maintenance: data.maintenance.filter(row => clientDevices.has(row.deviceId)),
  } : data
  const projectRows = projectSummary(dashboardData, records.transactions, records.projects)
  return <Page className="demo-overview" title={<>Welcome to <span>Dashboard</span></>} description={'Hello ' + (isClient ? session.name : 'Admin') + ', here is your system overview.'}>
    <OverviewMetrics data={data} records={records} now={now} isClient={isClient} />
    {!isClient && <QuickActions />}
    <OverviewCharts data={dashboardData} now={now} />
    <DashboardDetails data={dashboardData} now={now} projects={projectRows} transactions={records.transactions} />
  </Page>
}

