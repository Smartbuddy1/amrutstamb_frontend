import logo from '../assets/logo.png'
import toast from 'react-hot-toast'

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
async function loadClientLogo(source) {
  if (source !== logo && !source?.startsWith?.('data:image/')) return null
  try {
    const image = new Image()
    image.src = source
    await image.decode()
    const scale = Math.min(1, 600 / image.naturalWidth, 600 / image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    return { src: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height }
  } catch {
    return null
  }
}

export function checkExportSize(rows, columns, format) {
  const limit = format === 'xlsx' ? 200000 : 20000
  if (rows.length * columns.length > limit) {
    throw new Error('Narrow the filters to ' + Math.floor(limit / columns.length) + ' rows or fewer per export.')
  }
}

async function generate(format, title, columns, rows, options) {
  checkExportSize(rows, columns, format)
  let budget = format === 'xlsx' ? 8000000 : 1000000
  for (const row of rows) for (const value of row) {
    if (typeof value === 'string') budget -= value.length
    if (budget < 0) throw new Error('Too much text to export. Narrow the filters and retry.')
  }
  if (format !== 'xlsx') {
    const [companyLogo, clientLogo] = await Promise.all([loadClientLogo(logo), loadClientLogo(options.clientLogo)])
    if ((options.expectClientLogo || options.clientLogo) && !clientLogo) {
      toast('Client logo missing or unreadable. Using the company logo instead.')
    }
    if (!companyLogo) toast('Company logo could not be loaded.')
    options = { ...options, companyLogo, clientLogo }
  }
  const worker = new Worker(new URL('./export.worker.js', import.meta.url), { type: 'module' })
  try {
    const bytes = await new Promise((resolve, reject) => {
      worker.onerror = () => reject(new Error('Could not prepare the export.'))
      worker.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.bytes)
      worker.postMessage({ format, title, columns, rows, options })
    })
    return new Blob([bytes], { type: format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf' })
  } finally {
    worker.terminate()
  }
}
export async function exportToPDF(title, columns, rows, options = {}) {
  download(await generate('pdf', title, columns, rows, options), filename(title) + '.pdf')
}
export async function exportToExcel(title, columns, rows, options = {}) {
  download(await generate('xlsx', title, columns, rows, options), filename(title) + '.xlsx')
}
export async function printDocument(title, columns, rows, options = {}) {
  const preview = window.open('', '_blank')
  if (!preview) throw new Error('Allow pop-ups to print this document.')
  try {
    const url = URL.createObjectURL(await generate('print', title, columns, rows, options))
    preview.location.replace(url)
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (error) {
    preview.close()
    throw error
  }
}
export const handlePrint = () => window.print()
