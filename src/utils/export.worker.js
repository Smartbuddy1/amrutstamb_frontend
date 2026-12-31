import jsPDF, { GState } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { workbook } from './workbook.js'

const safe = (value) => String(value ?? '—').replaceAll('₹', 'INR ').replaceAll('—', '-')
const generated = () => new Date()
function summary(title, rows, options) {
  return [['Report', title], ['Data', 'Demonstration data'], ['Generated', generated()],
    ['Project', options.project || 'All projects'], ['Filters', options.filters || 'All records'], ['Records', rows.length], ...(options.totals || [])]
}
const display = value => value instanceof Date ? value.toLocaleString('en-IN') : safe(value)
function pdfDocument(title, columns, rows, options) {
  const { companyLogo, clientLogo } = options
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  function drawLogo(mark, x) {
    if (!mark) return
    const scale = Math.min(34 / mark.width, 21 / mark.height)
    const width = mark.width * scale
    const height = mark.height * scale
    doc.addImage(mark.src, 'PNG', x - width / 2, 18 - height / 2, width, height)
  }
  const pageWidth = doc.internal.pageSize.getWidth()
  const center = pageWidth / 2
  const timestamp = generated()
  const transactionLog = title === 'Transactions' || title === 'Transaction Logs'
  const headingWidth = pageWidth - 108
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  const heading = doc.splitTextToSize(transactionLog ? 'TRANSACTION LOGS REPORT' : safe(title).toUpperCase(), headingWidth)
  const clientName = options.clientName || options.client
  const machineId = options.machineId || options.sthambhId
  doc.setFontSize(10)
  const clientLines = !transactionLog && clientName ? doc.splitTextToSize('Client Name: ' + safe(clientName), headingWidth) : []
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  const details = transactionLog ? [] : [
    machineId && 'Amrut Sthambh ID: ' + safe(machineId),
    options.location && 'Location: ' + safe(options.location),
    options.dateRange && 'Date: ' + safe(options.dateRange),
    options.project && 'Project: ' + safe(options.project),
    options.filters && safe(options.filters),
    ...(options.totals || []).map(([label, value]) => safe(label) + ': ' + display(value)),
  ].filter(Boolean)
  const dateTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
  })
  const toMinute = date => dateTime.format(date).replace(',', '').toUpperCase()
  const transactionPdf = transactionLog || title.startsWith('Demo receipt ') || title.includes('Transaction Report')
  const lines = ['Generated on: ' + (transactionPdf ? toMinute(timestamp) : timestamp.toLocaleString('en-US')), ...details]
    .flatMap(line => doc.splitTextToSize(line, headingWidth))
  const clientY = 20 + heading.length * 7
  const detailsY = clientY + clientLines.length * 5
  const dividerY = detailsY + lines.length * 4 + 3
  const headers = { 'Transaction ID': 'Trans ID', Project: 'Project Name', Amount: 'Amount (Rs)', 'Payment status': 'Status' }
  const widths = { 'Transaction ID': 46, 'Machine ID': 23.5, Project: 31, Amount: 25.5, 'Date & Time': 36.5 }
  function cell(value, index) {
    if (transactionPdf && value instanceof Date) return toMinute(value)
    if (columns[index] === 'Date & Time' || columns[index] === 'Transaction date and time') {
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
        const date = new Date(value)
        if (Number.isFinite(+date)) return toMinute(date)
      }
      return safe(value).replace(/(\d{1,2}:\d{2}):\d{2}(?:\.\d+)?/, '$1')
    }
    if (!transactionLog) return display(value)
    if (columns[index] === 'Payment status') return value === 'Successful' ? 'success' : safe(value).toLowerCase()
    return display(value)
  }
  const compact = columns.length > 6
  autoTable(doc, {
    head: [columns.map(label => transactionLog ? headers[label] || safe(label) : safe(label))],
    body: rows.map(row => row.map(cell)),
    startY: dividerY + 4,
    margin: { top: 12, bottom: 38, left: 14, right: 14 },
    theme: 'grid',
    styles: {
      fontSize: columns.length > 10 ? 6 : compact ? 7 : 9,
      cellPadding: compact ? 1.5 : { top: 3.8, bottom: 3.8, left: 2, right: 2 },
      halign: 'center', valign: 'middle', overflow: 'linebreak',
      lineColor: [37, 99, 235], lineWidth: 0.15, textColor: [71, 85, 105],
    },
    columnStyles: transactionLog && columns.includes('Project')
      ? Object.fromEntries(columns.map((label, i) => [i, { cellWidth: widths[label] || 'auto' }])) : {},
    headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [240, 253, 246] },
    bodyStyles: { fillColor: 255 },
    rowPageBreak: 'avoid',
    didDrawPage: ({ pageNumber }) => {
      if (pageNumber !== 1) return
      drawLogo(clientLogo || companyLogo, 31)
      drawLogo(companyLogo, pageWidth - 31)
      doc.setTextColor(16, 185, 129)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(14)
      doc.text(heading, center, 20, { align: 'center' })
      doc.setTextColor(37, 99, 235)
      doc.setFontSize(10)
      if (clientLines.length) doc.text(clientLines, center, clientY, { align: 'center' })
      doc.setTextColor(71, 85, 105)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.text(lines, center, detailsY, { align: 'center' })
      doc.setDrawColor(37, 99, 235)
      doc.setLineWidth(.5)
      doc.line(14, dividerY, pageWidth - 14, dividerY)
    },
  })
  const count = doc.getNumberOfPages()
  const finalPage = count
  const generatedAt = timestamp.toLocaleString('en-GB', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
  })
  for (let page = 1; page <= count; page++) {
    doc.setPage(page)
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    if (companyLogo) {
      const width = 80
      const height = width * companyLogo.height / companyLogo.width
      doc.saveGraphicsState()
      doc.setGState(new GState({ opacity: 0.045 }))
      doc.addImage(companyLogo.src, 'PNG', center - width / 2, (pageHeight - height) / 2, width, height)
      doc.restoreGraphicsState()
    }
    const footerY = pageHeight - 21
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(71, 85, 105)
    doc.setDrawColor(203, 213, 225)
    doc.setLineWidth(.6)
    doc.line(14, footerY - 3, pageWidth - 14, footerY - 3)
    doc.setFontSize(7.5)
    doc.text('AARYA INNOVTECH PVT. LTD.  |  +91 9359604384  |  https://aaryainnovtech.com/', 14, footerY + 2)
    doc.text('Page ' + page + ' of ' + count, pageWidth - 14, footerY + 2, { align: 'right' })
    doc.text('Nashik Office: Flat No.4A, Sayali Darshan A-Wing, Makhamalabad Road, Nashik-422003.', 14, footerY + 7)
    doc.text('Generated on: ' + generatedAt, pageWidth - 14, footerY + 7, { align: 'right' })
    if (page === finalPage) {
      const signatureY = pageHeight - 35
      doc.setDrawColor(148, 163, 184)
      doc.setLineWidth(.25)
      doc.line(24, signatureY, 94, signatureY)
      doc.line(pageWidth - 94, signatureY, pageWidth - 24, signatureY)
      doc.setFontSize(8)
      doc.text('System Administrator', 59, signatureY + 5, { align: 'center' })
      doc.text('Authorized Signatory', pageWidth - 59, signatureY + 5, { align: 'center' })
    }
  }
  return doc
}

self.onmessage = ({ data: { format, title, columns, rows, options } }) => {
  try {
    if (format === 'xlsx') {
      // Excel stores wall time without a time zone. Match the transaction table in IST.
      const records = rows.map(row => row.map((value, i) =>
        columns[i] === 'Date & Time' && value instanceof Date
          ? new Date((Math.floor(+value / 60000) + 330) * 60000) : value))
      const bytes = workbook(columns, records, summary(title, rows, options))
      self.postMessage({ bytes }, [bytes.buffer])
    } else {
      const doc = pdfDocument(title, columns, rows, options)
      if (format === 'print') doc.autoPrint()
      const bytes = doc.output('arraybuffer')
      self.postMessage({ bytes }, [bytes])
    }
  } catch (error) {
    self.postMessage({ error: error.message || 'Export failed.' })
  }
}
