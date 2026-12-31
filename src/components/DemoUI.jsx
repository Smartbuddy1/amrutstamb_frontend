import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Eye, FileText, Search } from 'lucide-react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import Modal from './Modal.jsx'
import { checkExportSize, exportToExcel, exportToPDF } from '../utils/exportUtils.js'
import { dateText, money, nameOf, projectFor } from '../services/selectors.js'
import { useDemo } from '../context/DemoContext.jsx'

export const col = (label, key, display) => ({ label, value: typeof key === 'function' ? key : row => row[key], display })
export const calendar = (key, label = 'Created date') => col(label, row => row[key] ? new Date(row[key]) : null)
export const currency = (label, key, code) => col(label, key, value => value == null ? '—' : money(value, code))
export const statusCol = (label, key) => col(label, key, value => value == null ? '—' : <Badge value={value} />)
export const projectCol = (data) => col('Project', row => nameOf(projectFor(data, row.projectId)))
export function toRows(columns, rows, format = 'pdf') {
  checkExportSize(rows, columns, format)
  return rows.map(row => columns.map(column => column.value(row)))
}
export function Btn({ children, primary, className = '', ...props }) {
  return <button type="button" className={'btn demo-button ' + (primary ? 'demo-primary ' : 'btn-secondary ') + className} {...props}>{children}</button>
}
export function IconAction({ icon: Icon, label, danger = false, ...props }) {
  return <Btn className={'demo-row-icon' + (danger ? ' demo-row-icon-danger' : '')} aria-label={label} title={label} {...props}>
    <Icon size={16} aria-hidden="true" />
  </Btn>
}
export function notify(action, message) {
  return Promise.resolve().then(action).then(result => {
    if (message) toast.success(message)
    return result
  }).catch(error => { toast.error(error?.message || 'Unable to complete the action.'); throw error })
}
export const run = (action, message) => { void notify(action, message).catch(() => {}) }
export function visibleTableColumns(columns, summary) {
  return summary ? summary.map(label => columns.find(column => column.label === label)).filter(Boolean) : columns.slice(0, 5)
}
export function ExportButtons({ title, columns, rows, options, excelFirst = false, pdfColumns = visibleTableColumns(columns) }) {
  const account = useOutletContext()
  const [busy, setBusy] = useState(false)
  async function prepare(format) {
    setBusy(true)
    try {
      const pdf = format === 'pdf'
      const fields = pdf ? pdfColumns : columns
      const save = pdf ? exportToPDF : exportToExcel
      const settings = account?.role === 'Client'
        ? { ...options, clientLogo: account.clientLogo, expectClientLogo: true } : options
      await save(title, fields.map(column => column.label), toRows(fields, rows, format), settings)
    } finally {
      setBusy(false)
    }
  }
  const pdf = <Btn className="demo-export-pdf" disabled={busy} onClick={() => run(() => prepare('pdf'))}><FileText size={15} /> PDF</Btn>
  const excel = <Btn className="demo-export-excel" disabled={busy} onClick={() => run(() => prepare('xlsx'))}><Download size={15} /> Excel</Btn>
  return <div className="demo-actions" aria-busy={busy}>{busy && <small role="status">Preparing...</small>}{excelFirst ? <>{excel}{pdf}</> : <>{pdf}{excel}</>}</div>
}
export function Page({ title, description, actions, children, className = '' }) {
  return <div className={`demo-page ${className}`}>
    <div className="dashboard-header"><div className="dashboard-welcome"><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions}</div>
    {children}
  </div>
}
export function Badge({ value }) {
  const kind = ['Available', 'Active', 'Ready', 'Online', 'Successful', 'Completed', 'Enabled', 'Resolved', 'Read', 'Healthy'].includes(value) ? 'good'
    : ['Offline', 'Critical', 'Failed', 'Activation Failed'].includes(value) ? 'bad'
      : ['Warning', 'Pending', 'Open', 'Assigned', 'In Progress', 'Waiting for Activation'].includes(value) ? 'warn'
        : ['Busy', 'Running', 'Activated', 'Unread', 'Info'].includes(value) ? 'info' : 'neutral'
  return <span className={'demo-badge ' + kind}>{value}</span>
}
export const opts = (items) => items.map(item => typeof item === 'string' ? [item, item] : [item.id, item.name])
export function Field({ label, options, multiple, textarea, hint, ...props }) {
  return <label className="demo-field"><span>{label}</span>
    {options ? <select className="form-input" multiple={multiple} {...props}>{options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>
      : textarea ? <textarea className="form-input" rows={3} {...props} /> : <input className="form-input" {...props} />}
    {hint && <small>{hint}</small>}
  </label>
}
export function Filter({ label, value = '', onChange, options }) {
  return <Field label={label} value={value} onChange={event => onChange(event.target.value)} options={options} />
}
export function SearchBox({ value, onChange, label = 'Search records', placeholder }) {
  return <label className={'demo-field' + (placeholder ? ' demo-reference-search' : '')}>
    <span className={placeholder ? 'demo-sr-only' : undefined}>{label}</span>
    <div className="demo-search"><Search size={16} /><input className="form-input" type="search" placeholder={placeholder}
      value={value} onChange={event => onChange(event.target.value)} /></div>
  </label>
}
export function searchRows(rows, columns, query) {
  const q = query.trim().toLowerCase()
  return q ? rows.filter(row => columns.some(column => String(column.value(row) ?? '').toLowerCase().includes(q))) : rows
}
export function Tabs({ values, current, change }) {
  return <div className="demo-tabs" aria-label="Sections">{values.map(value =>
    <Btn key={value} aria-pressed={current === value} primary={current === value} onClick={() => change(value)}>{value}</Btn>)}</div>
}
export function Details({ columns, row }) {
  const { data } = useDemo()
  return <dl className="demo-detail">{columns.map(column => <div key={column.label}><dt>{column.label}</dt>
    <dd>{renderValue(column, row, data.settings.dateFormat)}</dd></div>)}</dl>
}
function renderValue(column, row, locale) {
  const value = column.value(row)
  return column.display ? column.display(value, row) : value instanceof Date ? dateText(value, locale) : value == null || value === '' ? '—' : String(value)
}
const compare = (a, b) => (typeof a === 'number' && typeof b === 'number') || (a instanceof Date && b instanceof Date) ? a - b
  : String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true })
export function RecordTable({ columns, rows, actions, summary, onView, viewColumn, detailColumns = columns, detailActions,
  pageSize = 10, empty = 'No records match the selected filters.' }) {
  const { data } = useDemo()
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState(null)
  const [viewedId, setViewedId] = useState(null)
  useEffect(() => { setPage(0) }, [rows.length])
  const compact = Boolean(summary) || columns.length > 5
  const visibleColumns = visibleTableColumns(columns, summary)
  const viewEnabled = compact || Boolean(onView)
  const viewed = rows.find(row => row.id === viewedId)
  const closeDetails = () => setViewedId(null)
  const hasActions = (viewEnabled && !viewColumn) || actions
  const ordered = sort ? [...rows].sort((a, b) => sort.direction * compare(sort.column.value(a), sort.column.value(b))) : rows
  const last = Math.max(0, Math.ceil(rows.length / pageSize) - 1)
  const current = Math.min(page, last)
  if (!rows.length) return <p className="demo-empty">{empty}</p>
  return <div className={'demo-table-card' + (compact ? ' demo-table-compact' : '')}>
    <div className="demo-table-wrap" tabIndex={0} role="region" aria-label="Scrollable data table">
      <table className="demo-table"><thead><tr>{visibleColumns.map(column => {
        const sorted = sort?.column.label === column.label
        return <th key={column.label} scope="col" aria-sort={sorted ? sort.direction === 1 ? 'ascending' : 'descending' : undefined}>
          <button type="button" onClick={() => { setSort({ column, direction: sorted ? -sort.direction : 1 }); setPage(0) }}>
            {column.label}{sorted && (sort.direction === 1 ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
          </button></th>
      })}{hasActions && <th scope="col" className="demo-table-actions">Actions</th>}</tr></thead>
      <tbody>{ordered.slice(current * pageSize, (current + 1) * pageSize).map((row, index) => <tr key={row.id || index}>
        {visibleColumns.map(column => <td key={column.label}>{column.label === viewColumn
          ? <button type="button" className="demo-record-link" onClick={() => onView(row)}>{renderValue(column, row, data.settings.dateFormat)}</button>
          : renderValue(column, row, data.settings.dateFormat)}</td>)}
        {hasActions && <td className="demo-table-actions"><div className="demo-actions">
          {viewEnabled && !viewColumn && <IconAction icon={Eye} label={'View details · ' + (row.name || row.id || 'row ' + (index + 1))}
            onClick={() => onView ? onView(row) : setViewedId(row.id)} />}
          {actions?.(row)}
        </div></td>}
      </tr>)}</tbody></table>
    </div>
    <div className="demo-pagination"><span>{current * pageSize + 1}–{Math.min(rows.length, (current + 1) * pageSize)} of {rows.length}</span>
      <div className="demo-actions">
        <Btn aria-label="Previous page" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft size={16} /></Btn>
        <Btn aria-label="Next page" disabled={current === last} onClick={() => setPage(current + 1)}><ChevronRight size={16} /></Btn>
      </div>
    </div>
    {viewed && <Modal isOpen title={viewed.name || 'Record ' + viewed.id} onClose={closeDetails}>
      <Details columns={detailColumns} row={viewed} />
      {detailActions && <div className="demo-actions demo-modal-actions">{detailActions(viewed, closeDetails)}</div>}
    </Modal>}
  </div>
}
export function Confirm({ title, children, close, action, success }) {
  const [pending, setPending] = useState(false)
  return <Modal isOpen title={title} onClose={pending ? undefined : close}>
    <p>{children}</p><div className="demo-actions demo-modal-actions">
      <Btn disabled={pending} onClick={close}>Cancel</Btn>
      <Btn primary disabled={pending} onClick={() => {
        setPending(true)
        void notify(action, success).then(close).catch(() => setPending(false))
      }}>{pending ? 'Saving…' : 'Confirm'}</Btn>
    </div>
  </Modal>
}
export function RecordForm({ title, schema, initial, close, save, success = 'Changes saved', modalClassName, saveLabel = 'Save' }) {
  const [form, setForm] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ref = useRef(null)
  async function submit(event) {
    event.preventDefault()
    if (ref.current) return
    ref.current = true
    setBusy(true)
    setError('')
    try {
      const values = {}
      for (const field of schema) {
        if (field.readOnly) continue
        const value = form[field.key]
        values[field.key] = field.multiple ? value || [] : field.type === 'number' ? value === '' || value == null ? null : Number(value) : String(value ?? '').trim()
      }
      await save(values)
      toast.success(success)
      close()
    } catch (failure) {
      setError(failure.message || 'Unable to save changes.')
      ref.current = false
      setBusy(false)
    }
  }
  return <Modal isOpen title={title} className={modalClassName} onClose={busy ? undefined : close}><form onSubmit={submit}>
    <div className="demo-form-grid">{schema.map(({ key, ...field }) => <Field {...field} key={key}
      value={form[key] ?? field.value ?? (field.multiple ? [] : '')}
      onChange={event => setForm(current => ({
        ...current, [key]: field.multiple ? Array.from(event.target.selectedOptions, option => option.value) : event.target.value,
      }))} />)}</div>
    {error && <p className="demo-error" role="alert">{error}</p>}
    <div className="demo-actions demo-modal-actions"><Btn disabled={busy} onClick={close}>Cancel</Btn>
      <Btn primary type="submit" disabled={busy}>{busy ? 'Saving…' : saveLabel}</Btn></div>
  </form></Modal>
}
export function useFilters(initial = {}) {
  const [filters, setFilters] = useState(initial)
  return [filters, (key, value) => setFilters(current => ({ ...current, [key]: value, ...(key === 'projectId' ? { deviceId: '' } : {}) }))]
}
export function useAddShortcut(enabled = true) {
  const [params, setParams] = useSearchParams()
  const opened = enabled && params.get('action') === 'add'
  return [opened, () => {
    if (!opened) return
    const next = new URLSearchParams(params)
    next.delete('action')
    setParams(next, { replace: true })
  }]
}
export function ScopeFilters({ filters, change, projects = true, devices = true, dates = true, locations = false }) {
  const { data } = useDemo()
  return <>
    {projects && <Filter label="Project" value={filters.projectId} onChange={value => change('projectId', value)} options={[['', 'All projects'], ...opts(data.projects)]} />}
    {devices && <Filter label="Amrut Sthambh" value={filters.deviceId} onChange={value => change('deviceId', value)}
      options={[['', 'All Sthambhs'], ...opts(data.devices.filter(row => !filters.projectId || row.projectId === filters.projectId))]} />}
    {locations && <Filter label="Location" value={filters.location} onChange={value => change('location', value)}
      options={[['', 'All locations'], ...opts([...new Set([...data.projects, ...data.devices].map(row => row.location))])]} />}
    {dates && <Filter label="Date range" value={filters.period} onChange={value => change('period', value)}
      options={['All dates', 'Today', 'Yesterday', 'This Week', 'This Month', 'This Year', 'Custom Date Range'].map(label => [label === 'All dates' ? '' : label, label])} />}
    {dates && filters.period === 'Custom Date Range' && <>
      <Field label="From" type="date" value={filters.from || ''} max={filters.to || undefined} onChange={event => change('from', event.target.value)} />
      <Field label="To" type="date" value={filters.to || ''} min={filters.from || undefined} onChange={event => change('to', event.target.value)} />
    </>}
  </>
}
export const qrTypes = [['', 'All QR types'], ['Project QR', 'Project QR'], ['Sthambh QR', 'Sthambh QR']]
export function exportOptions(data, filters, totals) {
  const labels = { projectId: 'Project', deviceId: 'Sthambh', qrType: 'QR type', query: 'Search', period: 'Date range', connection: 'Device status', report: 'Report type' }
  return { project: projectFor(data, filters.projectId)?.name, totals,
    filters: Object.entries(filters).filter(([key, value]) => value && (!['from', 'to'].includes(key) || filters.period === 'Custom Date Range')).map(([key, value]) =>
      (labels[key] || key.charAt(0).toUpperCase() + key.slice(1)) + ' ' + (key === 'projectId' ? nameOf(projectFor(data, value)) : key === 'deviceId' ? nameOf(data.devices.find(item => item.id === value)) : value)).join(', ') }
}

