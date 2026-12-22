import { useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { QRCodeCanvas } from 'qrcode.react'
import { Copy, Download, ExternalLink, Printer, QrCode } from 'lucide-react'
import Modal from '../components/Modal.jsx'
import { Badge, Btn, Confirm, Details, ExportButtons, Field, Filter, Page, RecordTable, SearchBox, calendar, col,
  currency, exportOptions, opts, run, searchRows, statusCol, useFilters } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { qr } from '../services/demo.js'
import { availability, effective, nameOf, paid, projectFor, revenue } from '../services/selectors.js'
import { download } from '../utils/exportUtils.js'

export function paymentLink(isProject, token) {
  const base = import.meta.env.VITE_PUBLIC_FRONTEND_URL?.trim() || new URL(import.meta.env.BASE_URL, window.location.origin).href
  return new URL('pay/' + (isProject ? 'project' : 'sthambh') + '/' + encodeURIComponent(token), base.replace(/\/$/, '') + '/').href
}
export function qrColumns(data, isProject) {
  return [
    col(isProject ? 'Project ID' : 'Sthambh ID', 'id'), col(isProject ? 'Project' : 'Amrut Sthambh', 'name'),
    ...(!isProject ? [col('Project', row => nameOf(projectFor(data, row.projectId))), col('Device ID', 'deviceId')] : []),
    col('Location', 'location'),
    ...(!isProject ? [currency('Payment amount', row => effective(row, projectFor(data, row.projectId), 'amount'), data.settings.currency),
      col('Shower duration (s)', row => effective(row, projectFor(data, row.projectId), 'duration'))] : []),
    statusCol('QR status', row => row.qr.enabled ? 'Enabled' : 'Disabled'),
    col('Total scans', row => data.scans.filter(item => item.qrOwnerId === row.id).length),
    col('Successful payments', row => paid(data.transactions.filter(item => item.qrOwnerId === row.id)).length),
    currency('QR revenue', row => revenue(data.transactions.filter(item => item.qrOwnerId === row.id)), data.settings.currency),
    calendar('createdAt', 'Record created'), calendar('qrCreatedAt', 'QR generated'),
  ]
}
export function QRPanel({ record, isProject }) {
  const { data, now } = useDemo()
  const [regenerating, setRegenerating] = useState(false)
  const [history, setHistory] = useState(false)
  const [copyFallback, setCopyFallback] = useState(false)
  const ref = useRef(null)
  const link = paymentLink(isProject, record.qr.token)
  const project = isProject ? record : projectFor(data, record.projectId)
  const rows = data.transactions.filter(item => item.qrOwnerId === record.id)
  const canvas = () => ref.current.querySelector('canvas')
  const columns = [col('Transaction ID', 'id'), statusCol('Payment status', 'status'), currency('Amount', 'amount', data.settings.currency), calendar('createdAt', 'Transaction date')]
  const qrPdf = async () => {
    const { default: JsPDF } = await import('jspdf')
    const doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    doc.setFontSize(19)
    doc.text('Amrut Sthambh', 20, 24)
    doc.setFontSize(12)
    doc.text(project.name + (isProject ? '' : ' / ' + record.name), 20, 34)
    doc.text(record.id + ' | Demo payment QR', 20, 42)
    doc.addImage(canvas(), 'PNG', 20, 49, 67, 67)
    doc.setFontSize(9)
    const urlLines = doc.splitTextToSize(link, 170)
    doc.text(urlLines, 20, 126)
    doc.link(20, 122, 170, urlLines.length * 5, { url: link })
    return doc
  }
  function printQr() {
    const preview = window.open('', '_blank')
    if (!preview) throw new Error('Allow pop-ups to print the QR.')
    return qrPdf().then(doc => { doc.autoPrint(); preview.location.replace(doc.output('bloburl')) }).catch(error => {
      preview.close()
      throw error
    })
  }
  return <div className="demo-stack">
    <div className="demo-qr-layout">
      <div ref={ref} className="demo-qr-canvas"><QRCodeCanvas value={link} size={256} level="M" includeMargin /></div>
      <div className="demo-stack">
        <h3>{record.name}</h3><p>{project.name} · {record.location}</p>
        <div className="demo-actions"><Badge value={record.qr.enabled ? 'Enabled' : 'Disabled'} />
          {!isProject && <Badge value={availability(data, record, now)} />}</div>
        <Details columns={qrColumns(data, isProject).filter(column => !['Location', 'Project', 'Amrut Sthambh', 'QR status'].includes(column.label))}
          row={{ ...record, qrCreatedAt: record.qr.createdAt }} />
      </div>
    </div>
    <Field label={copyFallback ? 'Select and copy this payment link' : 'Public payment link'} value={link} readOnly onFocus={event => event.target.select()} />
    {['localhost', '127.0.0.1', '[::1]'].includes(new URL(link).hostname) &&
      <p className="demo-note">Use a reachable frontend URL to scan from another device. A localhost link opens only on this computer.</p>}
    <p className="demo-note">Browser-local demo. Other browsers can open seeded links and keep their own demo data. Newly created and regenerated codes use this browser’s data.</p>
    <div className="demo-actions">
      <a className="btn demo-button btn-secondary" href={link} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open payment page</a>
      <Btn onClick={() => run(async () => {
        try { await navigator.clipboard.writeText(link) } catch { setCopyFallback(true); throw new Error('Select the payment link to copy it manually.') }
      }, 'Payment link copied')}><Copy size={15} /> Copy link</Btn>
      <Btn onClick={() => canvas().toBlob(blob => { if (blob) download(blob, record.id + '-QR.png') })}><Download size={15} /> PNG</Btn>
      <Btn onClick={() => run(async () => (await qrPdf()).save(record.id + '-QR.pdf'))}>QR PDF</Btn>
      <Btn onClick={() => run(printQr)}><Printer size={15} /> Print QR</Btn>
      <Btn onClick={() => run(() => qr.update(isProject, record.id, 'toggle'), 'QR status updated')}>{record.qr.enabled ? 'Disable QR' : 'Enable QR'}</Btn>
      <Btn onClick={() => setRegenerating(true)}>Regenerate QR</Btn>
      <Btn aria-expanded={history} onClick={() => setHistory(!history)}>{history ? 'Hide history' : 'View QR transactions'}</Btn>
    </div>
    {history && <RecordTable columns={columns} rows={rows} />}
    {regenerating && <Confirm title="Regenerate payment QR?" close={() => setRegenerating(false)}
      action={() => qr.update(isProject, record.id, 'regenerate')} success="New QR generated">
      The previous payment link will expire. Replace printed copies with the new QR.
    </Confirm>}
  </div>
}
export function QRModal({ record, isProject, close }) {
  return <Modal isOpen title="Payment QR · Demo" onClose={close}><QRPanel record={record} isProject={isProject} /></Modal>
}
export default function QrManagement() {
  const { tab } = useParams()
  const { data } = useDemo()
  const [preview, setPreview] = useState(null)
  const [filters, change] = useFilters()
  if (!['projects', 'sthambhs'].includes(tab)) return <Navigate to="/qr/projects" replace />
  const isProject = tab === 'projects'
  const collection = isProject ? data.projects : data.devices
  const columns = qrColumns(data, isProject)
  const rows = searchRows(collection.filter(row => (!filters.projectId || filters.projectId === (isProject ? row.id : row.projectId)) &&
    (!filters.status || row.qr.enabled === (filters.status === 'Enabled'))).map(row => ({ ...row, qrCreatedAt: row.qr.createdAt })), columns, filters.query || '')
  const modalRecord = collection.find(row => row.id === preview)
  const title = isProject ? 'Project QR codes' : 'Sthambh QR codes'
  return <Page title={title} description="Manage scannable links to the public demo checkout."
    actions={<ExportButtons title={title} columns={columns} rows={rows} options={exportOptions(data, filters)} />}>
    <div className="demo-tabs">
      <Link className={'btn demo-button ' + (isProject ? 'demo-primary' : 'btn-secondary')} to="/qr/projects">Project QR codes</Link>
      <Link className={'btn demo-button ' + (!isProject ? 'demo-primary' : 'btn-secondary')} to="/qr/sthambhs">Sthambh QR codes</Link>
    </div>
    <div className="demo-filters">
      <SearchBox value={filters.query || ''} onChange={value => change('query', value)} />
      <Filter label="Project" value={filters.projectId} onChange={value => change('projectId', value)} options={[['', 'All projects'], ...opts(data.projects)]} />
      <Filter label="QR status" value={filters.status} onChange={value => change('status', value)} options={[['', 'All statuses'], ...opts(['Enabled', 'Disabled'])]} />
    </div>
    <RecordTable key={tab} columns={columns} rows={rows} actions={row => <Btn onClick={() => setPreview(row.id)}><QrCode size={16} /> QR preview</Btn>} />
    {modalRecord && <QRModal key={modalRecord.id} record={modalRecord} isProject={isProject} close={() => setPreview(null)} />}
  </Page>
}


