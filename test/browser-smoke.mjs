import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { get } from 'node:https'
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'

const temp = path.resolve('.verification', String(process.pid))
const download = path.join(temp, 'downloads')
await mkdir(download, { recursive: true })
const base = 'https://127.0.0.1:4188'
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4188', '--strictPort'], { stdio: 'inherit' })
const browser = spawn(process.env.AMRUT_EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new',
  '--remote-debugging-port=9337', '--user-data-dir=' + path.join(temp, 'edge-' + process.pid), '--window-size=1440,1000', '--disable-gpu', '--ignore-certificate-errors',
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking', 'about:blank'], { stdio: 'ignore', windowsHide: true })
let socket
try {
  async function until(check, label) {
    let error
    for (let i = 0; i < 65; i++) {
      try { const result = await check(); if (result) return result } catch (failure) { error = failure }
      await delay(150)
    }
    throw new Error('Timed out: ' + label, { cause: error })
  }
  await until(() => new Promise((resolve, reject) => {
    get(base, { rejectUnauthorized: false }, response => {
      response.resume()
      resolve(response.statusCode === 200)
    }).on('error', reject)
  }), 'production preview')
  const pages = await until(async () => await (await fetch('http://127.0.0.1:9337/json/list')).json(), 'Edge CDP')
  socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve); socket.addEventListener('error', reject) })
  let nextId = 0
  const requests = new Map()
  const diagnostics = []
  socket.addEventListener('message', event => {
    const result = JSON.parse(event.data)
    if (result.id) {
      const finish = requests.get(result.id)
      requests.delete(result.id)
      finish(result)
    } else if (result.method === 'Runtime.exceptionThrown') {
      diagnostics.push(result.params.exceptionDetails.exception?.description || result.params.exceptionDetails.text)
    } else if (result.method === 'Runtime.consoleAPICalled' && ['warning', 'error'].includes(result.params.type)) {
      diagnostics.push(result.params.args.map(arg => arg.value || arg.description).join(' '))
    } else if (result.method === 'Log.entryAdded' && result.params.entry.level === 'error') {
      diagnostics.push(result.params.entry.text)
    }
  })
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++nextId
      requests.set(id, response => response.error ? reject(new Error(response.error.message)) : resolve(response.result))
      socket.send(JSON.stringify({ id, method, params }))
    })
  }
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Log.enable')
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: download })
  async function evaluate(expression) {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true })
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text)
    return response.result.value
  }
  const has = (label) => until(() => evaluate('document.body.innerText.includes(' + JSON.stringify(label) + ')'), label)
  const navigate = async (route, text) => { await send('Page.navigate', { url: base + route }); await has(text) }
  const click = label => evaluate(`(() => {
    const scope = [...document.querySelectorAll('dialog[open]')].at(-1) || document
    const node = [...scope.querySelectorAll('button, a')].find(el => el.getClientRects().length &&
      (el.textContent.trim() === ${JSON.stringify(label)} || el.getAttribute('aria-label') === ${JSON.stringify(label)}))
    if (!node || node.disabled) throw Error(JSON.stringify({ width: innerWidth, links: [...document.querySelectorAll('aside a')].map(a => a.textContent), scope: scope.tagName }) + ' Missing enabled control: ' + ${JSON.stringify(label)})
    node.click()
  })()`)
  async function field(label, value) {
    await evaluate(`(() => {
      const element = [...(([...document.querySelectorAll('dialog[open]')].at(-1) || document).querySelectorAll('label'))].find(el => el.firstElementChild?.textContent === ${JSON.stringify(label)}
        && el.getClientRects().length)?.querySelector('input, textarea, select')
      if (!element) throw new Error('Missing field ' + ${JSON.stringify(label)})
      const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')
      descriptor.set.call(element, ${JSON.stringify(value)})
      element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
    })()`)
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 940, deviceScaleFactor: 1, mobile: false })
  await navigate('/dashboard', 'Welcome to Dashboard')
  await has('Hello Admin, here is your system overview.')
  await until(() => evaluate('document.querySelector(".demo-sidebar-header img").naturalWidth > 0'), 'company logo')
  assert.equal(await evaluate('document.querySelector(".demo-top-header").textContent.includes("Demo Mode")'), false)
  assert.equal(await evaluate('document.querySelectorAll(".demo-stat-grid-headline .demo-stat").length'), 8)
  assert.equal(await evaluate('document.querySelectorAll(".demo-stat").length'), 8)
  assert.equal(await evaluate('[...document.querySelectorAll(".demo-overview button")].some(el => ["PDF", "Excel"].includes(el.textContent.trim()))'), false)
  await has('Unassigned Machines')
  await has('Machines Used (Today)')
  assert.equal(await evaluate('document.querySelectorAll(".demo-overview > .demo-filters, #additional-metrics").length'), 0)
  assert.equal(await evaluate('document.querySelectorAll(".demo-overview .recharts-wrapper").length'), 2)
  await has('Quick Actions')
  await has('7-Day Daily Revenue')
  await has('Machine Status Distribution')
  assert.equal(await evaluate('document.querySelectorAll("#dashboard-daily-revenue ~ details dl > div").length'), 7)
  await has('Top Revenue Projects')
  await has('Recent Activity')
  assert.equal(await evaluate('document.querySelector(".demo-overview-charts").nextElementSibling.classList.contains("demo-dashboard-details")'), true)
  assert.ok(await evaluate('document.querySelectorAll(".demo-project-ranking li").length > 0'))
  assert.ok(await evaluate('document.querySelectorAll(".demo-dashboard-feed time").length > 0'))
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".demo-overview .demo-dashboard-panel h2")].map(heading => heading.textContent)'),
    ['Top Revenue Projects', 'Recent Activity'])
  assert.equal(await evaluate('document.querySelector(".demo-dashboard-details").nextElementSibling'), null)
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".demo-stat-grid-headline")).gridTemplateColumns.split(" ").length'), 4)
  if (process.env.AMRUT_THEME_SCREENSHOTS === '1') {
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(path.join(temp, 'dashboard-desktop.png'), Buffer.from(data, 'base64'))
    await evaluate('document.querySelector(".demo-dashboard-details").scrollIntoView()')
    const panels = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(path.join(temp, 'dashboard-panels.png'), Buffer.from(panels.data, 'base64'))
    await evaluate('document.querySelector(".page-content").scrollTop = 0')
  }
  await click('Switch to dark theme')
  assert.equal(await evaluate('document.documentElement.dataset.theme'), 'dark')
  assert.equal(await evaluate('getComputedStyle(document.documentElement).colorScheme'), 'dark')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".demo-stat")).backgroundColor'), 'rgb(23, 35, 56)')
  if (process.env.AMRUT_THEME_SCREENSHOTS === '1') {
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(path.join(temp, 'dashboard-dark.png'), Buffer.from(data, 'base64'))
  }
  for (const [route, heading] of [
    ['/users', 'User Management'], ['/users?tab=staff', 'User Management'], ['/projects', 'Projects'],
    ['/machines', 'Machines'], ['/unassigned', 'Unassigned Machines'], ['/transactions', 'Transaction Logs'],
    ['/reports', 'Enterprise Reports'], ['/analytics', 'Graphical Analytics'], ['/monitoring', 'Live Device Monitoring'],
    ['/qr/projects', 'Project QR codes'], ['/configuration/payment', 'Payment configuration'],
    ['/configuration/duration', 'Shower duration'], ['/alerts', 'Alerts and Notifications'],
    ['/maintenance', 'Maintenance Management'], ['/activity', 'Activity Logs'], ['/settings', 'Settings'],
  ]) {
    await navigate(route, heading)
    await until(() => evaluate('document.querySelector("main h1")?.textContent.includes(' + JSON.stringify(heading) + ')'), heading)
    assert.equal(await evaluate('document.documentElement.dataset.theme'), 'dark', route)
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".demo-top-header")).backgroundColor'), 'rgb(23, 35, 56)', route)
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".page-content")).backgroundColor'), 'rgb(11, 19, 35)', route)
  }
  await navigate('/machines', 'Register Machine')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".demo-table thead")).backgroundColor'), 'rgb(29, 43, 65)')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 520, deviceScaleFactor: 1, mobile: false })
  await click('Register Machine')
  await until(() => evaluate('Boolean(document.querySelector("dialog[open] input"))'), 'dark dialog')
  assert.equal(await evaluate('getComputedStyle(document.querySelector("dialog[open] input")).backgroundColor'), 'rgb(16, 27, 45)')
  assert.deepEqual(await evaluate(`(() => {
    const dialog = document.querySelector("dialog[open]")
    const body = dialog.querySelector(".modal-body")
    body.scrollTop = body.scrollHeight
    return [
      getComputedStyle(dialog).overflowY,
      getComputedStyle(body).scrollbarWidth,
      getComputedStyle(document.querySelector(".page-content")).overflowY,
      body.scrollTop > 0,
      dialog.scrollTop,
    ]
  })()`), ['hidden', 'none', 'hidden', true, 0])
  if (process.env.AMRUT_THEME_SCREENSHOTS === '1') {
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(path.join(temp, 'machine-form-dark.png'), Buffer.from(data, 'base64'))
  }
  await click('Cancel')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 940, deviceScaleFactor: 1, mobile: false })
  await navigate('/pay/sthambh/demo-sth-0001', 'Pay Now · Demo')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".customer-card")).backgroundColor'), 'rgb(23, 35, 56)')
  await navigate('/login', 'Enter demo dashboard')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".auth-card")).backgroundColor'), 'rgb(23, 35, 56)')
  await navigate('/dashboard', 'Welcome to Dashboard')
  await click('Switch to light theme')
  for (const [shortcut, form] of [['Add Client', 'Add Client'], ['New Project', 'Project Details'], ['Register Machine', 'Machine Details']]) {
    await click(shortcut)
    await until(() => evaluate('document.querySelector("dialog[open] h3")?.textContent === ' + JSON.stringify(form)), form + ' shortcut')
    await click('Cancel')
    await until(() => evaluate('!document.querySelector("dialog[open]") && !location.search'), 'shortcut closed')
    await navigate('/dashboard', 'Welcome to Dashboard')
  }
  assert.deepEqual(await evaluate('[...document.querySelectorAll("#management-sidebar nav a")].map(el => el.textContent.trim())'),
    ['Dashboard', 'User Management', 'Projects', 'Machines', 'Unassigned', 'Transactions', 'Reports', 'Analytics'])
  await click('View projects')
  await has('Create Project')
  assert.equal(await evaluate('document.querySelectorAll(".demo-project-card").length'), 3)
  assert.equal(await evaluate('document.querySelectorAll(".demo-reference-page table").length'), 0)
  if (process.env.AMRUT_THEME_SCREENSHOTS === '1') {
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(path.join(temp, 'projects-cards.png'), Buffer.from(data, 'base64'))
  }
  await click('Godavari Ghats')
  await has('Contact person')
  await has('Nashik, Maharashtra')
  await navigate('/projects', 'Create Project')
  await click('Edit ? Godavari Ghats')
  await until(() => evaluate('document.querySelector("dialog[open] h3")?.textContent === "Edit project"'), 'project edit icon')
  await click('Cancel')
  await click('Archive ? Godavari Ghats')
  await has('Archive this project?')
  await click('Cancel')
  await navigate('/users', 'Add Client')
  await has('Nashik Municipal Corporation')
  await click('Add Client')
  await field('Client name', 'Browser Test Client')
  await field('City', 'Nashik')
  await click('Save')
  await has('Browser Test Client')
  await click('Operations Staff (Technicians)')
  await has('Project Coordinator')
  await click('Unassigned')
  await has('DEMO-SPARE-1')
  assert.equal(await evaluate('document.querySelectorAll(".demo-table button[aria-label^=Edit]").length'), 0)
  await click('Assign ? Warehouse Unit A')
  await has('Change / Link PCB Hardware ID')
  await click('Enter Brand New ID')
  await field('New PCB ID', 'PCB-BROWSER')
  await click('Change PCB ID')
  await has('PCB ID updated')
  await click('Assign ? Warehouse Unit A')
  await field('Search Pre-Registered Machine', 'DEVICE-101')
  await field('Select Target Machine ID', 'STH-0001')
  await click('Link PCB & Send Command')
  await has('PCB linked to machine')
  assert.equal(await evaluate('document.querySelector(".demo-table").innerText.includes("PCB-BROWSER")'), false)
  await click('Machines')
  await click('View details · Ramkund North')
  await has('PCB-BROWSER')
  await click('Close')
  await navigate('/qr/projects', 'QR preview')
  await click('QR preview')
  await has('Public payment link')
  const firstQr = await evaluate('document.querySelector("dialog canvas").toDataURL()')
  const encodedLink = await evaluate('document.querySelector("dialog input").value')
  assert.match(encodedLink, /\/pay\/project\/demo-prj-0001$/)
  assert.ok(firstQr.length > 1000)
  await click('PNG')
  await click('QR PDF')
  await until(async () => { const files = await readdir(download); return files.includes('PRJ-0001-QR.pdf') && files.includes('PRJ-0001-QR.png') }, 'QR exports')
  assert.deepEqual([...await readFile(path.join(download, 'PRJ-0001-QR.png'))].slice(0, 4), [137, 80, 78, 71])
  await click('Close')
  await navigate('/qr/sthambhs', 'QR preview')
  await click('QR preview')
  assert.notEqual(await evaluate('document.querySelector("dialog canvas").toDataURL()'), firstQr)
  await click('Close')

  await navigate('/settings', 'Save settings')
  await field('Default payment amount for new projects', '17')
  await field('Default shower duration for new projects (seconds)', '2')
  await click('Save settings')
  await has('Settings saved')
  await navigate('/projects', 'Create Project')
  await click('Create Project')
  const projectFields = await evaluate('[...document.querySelectorAll("dialog[open] .demo-field > span")].map(label => label.textContent)')
  assert.deepEqual(projectFields, ['Client Name', 'Project Name', 'Work Order No', 'Sale Order No', 'State',
    'Project Start Date', 'Project Status', 'Project Completed Date', 'Remarks'])
  const clientId = await evaluate('[...document.querySelector("dialog[open] select").options].find(option => option.textContent === "Browser Test Client").value')
  for (const [label, value] of [['Client Name', clientId], ['Project Name', 'Browser Test Project'], ['Work Order No', 'WO-001'],
    ['Sale Order No', 'SO-001'], ['State', 'Maharashtra'], ['Project Start Date', '2025-12-01'],
    ['Project Status', 'Active'], ['Remarks', 'Browser test remarks']]) await field(label, value)
  await click('Save Project')
  await has('Browser Test Project')
  await until(async () => await evaluate('!document.querySelector("dialog[open]")'), 'project saved')
  await click('Browser Test Project')
  await has('SO-001')
  await has('WO-001')
  await has('Browser test remarks')
  await navigate('/machines', 'Register Machine')
  await click('Register Machine')
  assert.deepEqual(await evaluate('[...document.querySelectorAll("dialog h4")].map(el => el.textContent)'),
    ['Basic Information', 'Location Details', 'Timeline', 'Configuration & Pricing', 'Payment Modes Supported'])
  assert.equal(await evaluate('[...document.querySelectorAll("dialog .demo-field span")].some(el => ["Floor Time (s)", "Clean Floor After (showers)"].includes(el.textContent))'), false)
  assert.deepEqual(await evaluate('[...document.querySelectorAll("dialog input[name=paymentModes]")].map(el => el.value)'),
    ['Free (Button)', 'Coin Acceptor', 'UPI (QR Code)'])
  for (const [label, value] of [['Machine ID', 'BROWSER-1'], ['Client Name', clientId], ['Project Name', 'PRJ-0004'],
    ['Installation Address', 'Test ghat'], ['GPS Latitude', '19.076'], ['Installation Date', '2025-12-01'],
    ['Water Off After (s)', '3']]) await field(label, value)
  await click('Save Machine')
  await has('BROWSER-1')
  await until(async () => await evaluate('!document.querySelector("dialog[open]")'), 'device saved')
  await click('View details · BROWSER-1')
  await has('19.076')
  await has('Coin Acceptor, UPI (QR Code)')
  await click('Close')
  const store = 'JSON.parse(localStorage.getItem("amrut-sthambh-demo-v1"))'
  const tokens = await evaluate('[' + store + '.projects[0].qr.token,' + store + '.devices[0].qr.token]')
  assert.notEqual(tokens[0], tokens[1])
  await navigate('/pay/project/' + tokens[0], 'Pay Now · Demo')
  await has('BROWSER-1')
  await has('₹5.00')
  await click('Pay Now · Demo')
  await has('Payment Processing · Demo')
  await has('Payment Successful · Demo')
  await send('Page.reload')
  await has('Shower Session Completed')
  await evaluate('(() => { if (' + store + '.sessions.filter(row => row.deviceId === "STH-0009").length !== 1) throw Error("Duplicate session") })()')
  await navigate('/pay/sthambh/' + tokens[1], 'Pay Now · Demo')
  await field('Simulate payment outcome', 'Failed')
  await click('Pay Now · Demo')
  await has('Payment Failed · Demo')

  await navigate('/transactions', 'Transaction Logs')
  await click('Next page')
  await has('11–20')
  await click('Excel')
  const workbookPath = path.join(download, 'Transactions.xlsx')
  await until(async () => (await readdir(download)).includes('Transactions.xlsx'), 'full transaction export')
  const allRows = strFromU8(unzipSync(await readFile(workbookPath))['xl/worksheets/sheet1.xml'])
  const visibleCount = await evaluate(store + '.transactions.filter(row => ["Successful", "Failed"].includes(row.status)).length')
  assert.equal((allRows.match(/<row /g) || []).length, visibleCount + 1)
  assert.ok(await evaluate('[...document.querySelectorAll(".demo-table tbody tr")].every(row => ["Successful", "Failed"].includes(row.cells[5].textContent))'))
  await unlink(workbookPath)
  await field('Search transactions', 'BROWSER-1')
  await has('1–2 of 2')
  const paymentId = await evaluate(store + '.transactions[0].id')
  assert.equal(await evaluate('document.querySelectorAll(".demo-table-actions").length'), 0)
  assert.match(await evaluate('document.querySelector(".demo-table tbody tr").cells[4].textContent'), /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2} (AM|PM)$/)
  await click(paymentId)
  await has('Refund status')
  await has('Download receipt')
  await click('Close')
  await click('Excel')
  await click('PDF')
  await until(async () => { const files = await readdir(download); return files.includes('Transactions.pdf') && files.includes('Transactions.xlsx') }, 'filtered exports')
  assert.equal((await readFile(path.join(download, 'Transactions.pdf'))).subarray(0, 4).toString(), '%PDF')
  const records = strFromU8(unzipSync(await readFile(path.join(download, 'Transactions.xlsx')))['xl/worksheets/sheet1.xml'])
  assert.equal((records.match(/<row /g) || []).length, 3)
  assert.ok(records.includes('BROWSER-1'))

  await navigate('/reports', 'Enterprise Reports')
  await field('Client Name', 'browser test client')
  await click('Apply Filter')
  await has('1–1 of 1')
  await has('BROWSER-1')
  await click('Footfall (Usage) Report')
  await until(() => evaluate('document.querySelector(".demo-table thead")?.textContent.includes("Completed sessions")'), 'usage report columns')
  await has('BROWSER-1')
  await click('Maintenance Status')
  await has('No records match')
  await navigate('/analytics', 'Graphical Analytics')
  await has('Please select a Client')
  await field('Client Name', 'browser test client')
  await has('Revenue by day')
  await click('Download PDF')
  await until(async () => (await readdir(download)).includes('Graphical-Analytics.pdf'), 'analytics PDF')

  await navigate('/configuration/payment', 'Configure / bulk update')
  await click('Configure / bulk update')
  await field('Project', 'PRJ-0004')
  await field('Configuration type', 'Entire project')
  await field('New payment amount (INR)', '25')
  await click('Save configuration')
  await click('Confirm')
  await has('Configuration saved')
  await evaluate('(() => { if (' + store + '.projects[0].qr.token !== ' + JSON.stringify(tokens[0]) + ') throw Error("QR changed") })()')
  await navigate('/pay/sthambh/' + tokens[1], 'Payment Failed · Demo')
  await click('Try again')
  await has('₹25.00')

  await navigate('/maintenance', 'Add maintenance record')
  await click('Add maintenance record')
  await field('Amrut Sthambh', 'STH-0009')
  await field('Issue description', 'Test inspection')
  await click('Save')
  await has('Test inspection')
  await navigate('/pay/sthambh/' + tokens[1], 'under maintenance')
  await navigate('/qr/sthambhs', 'QR preview')
  await click('QR preview')
  await click('Disable QR')
  await has('Enable QR')
  await navigate('/pay/sthambh/' + tokens[1], 'QR Disabled')
  await navigate('/qr/sthambhs', 'QR preview')
  await click('QR preview')
  await click('Regenerate QR')
  await click('Confirm')
  await has('New QR generated')
  await navigate('/pay/sthambh/' + tokens[1], 'Invalid QR')

  await send('Emulation.setDeviceMetricsOverride', { width: 820, height: 1050, deviceScaleFactor: 1, mobile: true })
  await navigate('/dashboard', 'Welcome to Dashboard')
  assert.equal(await evaluate('document.documentElement.scrollWidth'), 820)
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
  await navigate('/dashboard', 'Welcome to Dashboard')
  assert.equal(await evaluate('document.documentElement.scrollWidth'), 390)
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".demo-stat-grid-headline")).gridTemplateColumns.split(" ").length'), 2)
  if (process.env.AMRUT_THEME_SCREENSHOTS === '1') {
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(path.join(temp, 'dashboard-mobile.png'), Buffer.from(data, 'base64'))
  }
  await click('Switch to dark theme')
  assert.equal(await evaluate('document.documentElement.dataset.theme'), 'dark')
  assert.equal(await evaluate('document.documentElement.scrollWidth'), 390)
  if (process.env.AMRUT_THEME_SCREENSHOTS === '1') {
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(path.join(temp, 'dashboard-mobile-dark.png'), Buffer.from(data, 'base64'))
  }
  await click('Open navigation')
  await click('Projects')
  await has('Create Project')
  await navigate('/pay/sthambh/' + tokens[1], 'Invalid QR')
  assert.equal(await evaluate('document.documentElement.scrollWidth'), 390)
  assert.deepEqual(diagnostics, [], diagnostics.join('\n'))
  console.log('Browser smoke passed: navigation, project and Sthambh creation, QR downloads, checkout, countdown reload, failure, pagination, filtered PDF/XLSX, and mobile layout.')
} finally {
  socket?.close()
  browser.kill()
  server.kill()
}







