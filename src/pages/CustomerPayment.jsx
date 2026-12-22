import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle, Droplets, LoaderCircle } from 'lucide-react'
import logo from '../assets/logo.png'
import { Badge, Btn, Field, notify } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { id } from '../mock/seed.js'
import { payments, qr } from '../services/demo.js'
import { availability, effective, money, projectFor, remaining, sessionState } from '../services/selectors.js'

const outcomes = [['Successful', 'Successful payment'], ['Failed', 'Failed payment'], ['Cancelled', 'Cancelled payment'], ['Activation Failed', 'Payment succeeds, shower activation fails']]
const messages = {
  Offline: 'This device is offline. Choose an available Sthambh or try again later.',
  Maintenance: 'This device is under maintenance.',
  Busy: 'A demo shower session is already in progress.',
  'Floor Cleaning': 'Floor cleaning is in progress. Please try again when cleaning finishes.',
  Inactive: 'This installation is inactive.',
  'Payment Disabled': 'Demo payments are disabled for this Sthambh.',
}
const clock = (seconds) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
function Result({ transaction, session, now, retry, currency, project, device }) {
  const state = sessionState(session, now)
  const pending = transaction.status === 'Pending'
  const success = transaction.status === 'Successful'
  const failed = state === 'Activation Failed'
  const complete = state === 'Completed'
  const seconds = session ? remaining(session, now) : transaction.duration
  const title = pending ? 'Payment Processing · Demo' : failed ? 'Payment Successful but Shower Activation Failed · Demo' : 'Payment ' + transaction.status + ' · Demo'
  return <div className="demo-stack">
    <div className="customer-result" aria-live="polite">
      {pending ? <LoaderCircle className="demo-spinner" size={32} /> : success && !failed ? <CheckCircle size={32} /> : <Droplets size={32} />}
      <h2>{title}</h2><p>{transaction.id}</p>
    </div>
    <dl className="demo-detail"><div><dt>Project</dt><dd>{project?.name}</dd></div><div><dt>Amrut Sthambh</dt><dd>{device?.name}</dd></div>
      <div><dt>{success ? 'Paid amount' : 'Demo amount'}</dt><dd>{money(transaction.amount, currency)}</dd></div>
      <div><dt>Configured duration</dt><dd>{transaction.duration} seconds</dd></div></dl>
    {success && <div className="customer-countdown">
      <div role="status"><Badge value={state} /></div>
      {complete ? <h3>Shower Session Completed</h3> : failed ? <p>The simulated activation failed. You can start a new demo attempt.</p> : <>
        <strong role="timer" aria-label="Remaining shower duration">{clock(seconds)}</strong>
        <progress aria-label="Remaining shower duration" max={transaction.duration} value={seconds} />
        <p>{state === 'Running' ? 'Shower Running · Demo' : state}</p>
      </>}
    </div>}
    {!pending && (!success || failed || complete) && <Btn primary onClick={retry}>{complete ? 'Start another demo' : 'Try again'}</Btn>}
  </div>
}
function Checkout({ kind, token }) {
  const { data, now } = useDemo()
  const [selected, setSelected] = useState('')
  const [outcome, setOutcome] = useState('Successful')
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const resumeKey = 'amrut-checkout:' + kind + ':' + token
  const [attempt, setAttempt] = useState(() => {
    try { return sessionStorage.getItem(resumeKey) || '' } catch { return '' }
  })
  const visit = useRef(null)
  const lock = useRef(false)
  const owner = qr.lookup(data, kind, token)
  const isProject = kind === 'project'
  const project = isProject ? owner : projectFor(data, owner?.projectId)
  const options = isProject ? data.devices.filter(device => device.projectId === project?.id) : owner ? [owner] : []
  const eligible = options.filter(device => availability(data, device, now) === 'Available')
  const device = isProject ? options.find(item => item.id === selected && eligible.includes(item)) || (eligible.length === 1 ? eligible[0] : null) : owner
  const transaction = data.transactions.find(item => item.id === attempt)
  const session = data.sessions.find(item => item.transactionId === attempt)
  const currency = data.settings.currency
  useEffect(() => {
    visit.current ||= id('SCAN')
    void qr.scan(kind, token, visit.current)
  }, [kind, token, owner?.id])
  function saveAttempt(value) {
    setAttempt(value)
    try {
      if (value) sessionStorage.setItem(resumeKey, value)
      else sessionStorage.removeItem(resumeKey)
    } catch { /* The current tab can continue with in-memory state. */ }
  }
  async function pay() {
    if (lock.current || !device) return
    lock.current = true
    setStarting(true)
    setError('')
    const attemptId = id('TX')
    try {
      await notify(() => payments.begin({ kind, token, deviceId: device.id, attemptId, outcome, visitId: visit.current }))
      saveAttempt(attemptId)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setStarting(false)
      lock.current = false
    }
  }
  return <main className="customer-page"><div className="customer-shell">
    <header className="customer-header"><img src={logo} alt="Aarya Innovtech" /><Badge value="Demo Mode" /></header>
    <div className="customer-card demo-stack">
      <div><p className="customer-product"><Droplets size={19} /> Amrut Sthambh</p><h1>{project?.name || 'Shower payments'}</h1></div>
      {transaction ? <Result transaction={transaction} session={session} now={now} retry={() => saveAttempt('')}
        currency={currency} project={projectFor(data, transaction.projectId)} device={data.devices.find(item => item.id === transaction.deviceId)} />
        : !owner ? <div role="status"><h2>Invalid QR</h2><p>Use a current Amrut Sthambh payment QR to open checkout.</p></div>
          : !owner.qr.enabled ? <div role="status"><h2>QR Disabled</h2><p>This demo payment link is disabled.</p></div>
            : <>
              {isProject && <fieldset className="customer-choices"><legend>Choose an Amrut Sthambh</legend>
                {options.map(item => {
                  const state = availability(data, item, now)
                  return <label key={item.id} className="customer-choice">
                    <input type="radio" name="device" checked={device?.id === item.id} disabled={starting || state !== 'Available'} onChange={() => setSelected(item.id)} />
                    <span><strong>{item.name}</strong><small>{item.location}</small></span><Badge value={state} />
                  </label>
                })}
                {!options.length && <p>This project has no Sthambhs.</p>}
                {!!options.length && !eligible.length && <p>No Sthambhs are available right now.</p>}
              </fieldset>}
              {device && <>
                <div className="customer-device"><div><h2>{device.name}</h2><p>{device.location}</p></div><Badge value={availability(data, device, now)} /></div>
                <dl className="demo-detail"><div><dt>Payment amount</dt><dd>{money(effective(device, project, 'amount'), currency)}</dd></div>
                  <div><dt>Shower duration</dt><dd>{effective(device, project, 'duration')} seconds</dd></div></dl>
                {availability(data, device, now) === 'Available' ? <>
                  <Field label="Simulate payment outcome" value={outcome} disabled={starting} options={outcomes} onChange={event => setOutcome(event.target.value)} />
                  <p>Select an outcome, then start the demo payment.</p>
                  <Btn primary disabled={starting} onClick={pay}>{starting ? 'Payment Initiated…' : 'Pay Now · Demo'}</Btn>
                </> : <p role="status">{messages[availability(data, device, now)]}</p>}
              </>}
              {error && <p className="demo-error" role="alert">{error}</p>}
            </>}
      <p className="demo-note">Simulated payment and shower controls. No money is collected and no physical shower is controlled.</p>
    </div>
    <Link className="customer-return" to="/dashboard">Management dashboard</Link>
  </div></main>
}
export default function CustomerPayment() {
  const { kind, token } = useParams()
  return <Checkout key={kind + '/' + token} kind={kind} token={token} />
}

