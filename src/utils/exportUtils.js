import logo from '../assets/logo.png'
import { workbook } from './workbook.js'

const safe = (value) => String(value ?? '—').replaceAll('₹', 'INR ').replaceAll('—', '-')
const filename = (title) => title.replace(/[^a-z0-9-]+/gi, '-').replace(/-$/, '')
export function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
const generated = () => new Date()
function summary(title, rows, options) {
  return [['Report', title], ['Data', 'Demonstration data'], ['Generated', generated()],
    ['Project', options.project || 'All projects'], ['Filters', options.filters || 'All records'], ['Records', rows.length], ...(options.totals || [])]
}
const display = value => value instanceof Date ? value.toLocaleString('en-IN') : safe(value)
export async function pdfDocument(title, columns, rows, options = {}) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const image = new Image()
  image.src = logo
  await image.decode().catch(() => null)
  const hasLogo = image.naturalWidth > 0
  const imageWidth = hasLogo ? Math.min(32, 12 * image.naturalWidth / image.naturalHeight) : 0
  const reportSummary = summary(title, rows, options)
  const pageWidth = doc.internal.pageSize.getWidth()
  const headingWidth = pageWidth - 2 * (18 + imageWidth)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  const heading = doc.splitTextToSize(safe(title).toUpperCase(), headingWidth)
  const clientY = 14 + heading.length * 6.5
  doc.setFontSize(11)
  const clientLines = options.client ? doc.splitTextToSize('Client Name: ' + safe(options.client), headingWidth) : []
  const summaryY = Math.max(26, clientY + clientLines.length * 4.5 + 2)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const lines = doc.splitTextToSize(reportSummary.slice(1).map(([label, value]) => label + ' · ' + display(value)).join('    |    '), pageWidth - 28)
  const dividerY = summaryY + lines.length * 3.5
  autoTable(doc, {
    head: [columns.map(safe)], body: rows.map(row => row.map(display)),
    margin: { top: dividerY + 4, bottom: 18, left: 14, right: 14 },
    tableWidth: 'auto',
    styles: { fontSize: columns.length > 10 ? 6 : columns.length > 6 ? 7 : 8, cellPadding: 1.5, overflow: 'linebreak' },
    headStyles: { fillColor: [16, 185, 129] }, alternateRowStyles: { fillColor: [240, 250, 245] }, horizontalPageBreak: true,
    didDrawPage: () => {
      const pageWidth = doc.internal.pageSize.getWidth()
      if (hasLogo) {
        doc.addImage(image, 'PNG', 14, 8, imageWidth, imageWidth * image.naturalHeight / image.naturalWidth)
        doc.addImage(image, 'PNG', pageWidth - 14 - imageWidth, 8, imageWidth, imageWidth * image.naturalHeight / image.naturalWidth)
      }
      doc.setTextColor(16, 185, 129)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(16)
      doc.text(heading, pageWidth / 2, 13, { align: 'center' })
      doc.setTextColor(37, 99, 235)
      doc.setFontSize(11)
      if (clientLines.length) doc.text(clientLines, pageWidth / 2, clientY, { align: 'center' })
      doc.setTextColor(71, 85, 105)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.text(lines, 14, summaryY)
      doc.setDrawColor(37, 99, 235)
      doc.setLineWidth(.7)
      doc.line(14, dividerY, pageWidth - 14, dividerY)
    },
  })
  const count = doc.getNumberOfPages()
  for (let page = 1; page <= count; page++) {
    doc.setPage(page)
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    doc.setDrawColor(203, 213, 225)
    doc.setLineWidth(.3)
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13)
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text('Amrut Sthambh · ' + safe(title), 14, pageHeight - 8)
    doc.text('Page ' + page + ' of ' + count, pageWidth - 14, pageHeight - 8, { align: 'right' })
  }
  return doc
}
export async function exportToPDF(title, columns, rows, options = {}) {
  const doc = await pdfDocument(title, columns, rows, options)
  doc.save(filename(title) + '.pdf')
}
export function exportToExcel(title, columns, rows, options = {}) {
  const bytes = workbook(columns, rows, summary(title, rows, options))
  download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename(title) + '.xlsx')
}
export function printDocument(title, columns, rows, options = {}) {
  const preview = window.open('', '_blank')
  if (!preview) throw new Error('Allow pop-ups to print this document.')
  void pdfDocument(title, columns, rows, options).then(doc => {
    doc.autoPrint()
    preview.location.replace(doc.output('bloburl'))
  }).catch(() => preview.close())
}
export const handlePrint = () => window.print()

