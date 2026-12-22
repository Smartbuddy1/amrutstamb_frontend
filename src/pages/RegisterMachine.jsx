import { useState } from 'react'
import toast from 'react-hot-toast'
import Modal from '../components/Modal.jsx'
import { Btn, Field, opts } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { devices } from '../services/demo.js'
import { clientDirectory, clientKey, projectFor } from '../services/selectors.js'

const modes = ['Free (Button)', 'Coin Acceptor', 'UPI (QR Code)']
function Section({ title, children }) {
  return <section><h4>{title}</h4><div className="demo-form-grid">{children}</div></section>
}

export default function RegisterMachine({ projectId, states, close }) {
  const { data } = useDemo()
  const clients = clientDirectory(data).filter(row => row.status === 'Active')
  const project = projectFor(data, projectId)
  const [clientId, setClient] = useState(clients.find(row => clientKey(row.name) === clientKey(project?.client))?.id || '')
  const [state, setState] = useState('')
  const [district, setDistrict] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const client = clients.find(row => row.id === clientId)
  const projects = data.projects.filter(row => row.status !== 'Archived' && client && clientKey(row.client) === clientKey(client.name))
  const locations = [...data.projects, ...data.devices].filter(row => row.state === state)
  const districts = [...new Set(locations.map(row => row.district).filter(Boolean))]
  const cities = [...new Set(locations.filter(row => row.district === district).map(row => row.city).filter(Boolean))]

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const values = Object.fromEntries(fields)
    for (const key of ['amount', 'latitude', 'longitude', 'duration']) {
      values[key] = values[key] === '' ? null : Number(values[key])
    }
    values.paymentModes = fields.getAll('paymentModes')
    setBusy(true)
    setError('')
    try {
      await devices.register(values)
      toast.success('Machine registered')
      close()
    } catch (failure) {
      setError(failure.message || 'Unable to register machine.')
      setBusy(false)
    }
  }

  return <Modal isOpen title="Machine Details" className="demo-project-create demo-machine-create" onClose={busy ? undefined : close}>
    <form onSubmit={submit}>
      <Section title="Basic Information">
        <Field name="deviceId" label="Machine ID" required />
        <Field name="status" label="Status" options={[['Active', 'Ready'], ['Inactive', 'Inactive'], ['Maintenance', 'Maintenance']]} required />
        <Field name="clientId" label="Client Name" required value={clientId} onChange={event => setClient(event.target.value)}
          options={[[ '', '-- Select Client --'], ...opts(clients)]} />
        <Field key={clientId} name="projectId" label="Project Name" required defaultValue={projects.some(row => row.id === projectId) ? projectId : ''}
          options={[['', '-- Select Project --'], ...opts(projects)]} />
      </Section>
      <Section title="Location Details">
        <Field name="state" label="State" value={state} onChange={event => { setState(event.target.value); setDistrict('') }}
          options={[['', '-- Select State --'], ...opts(states)]} />
        <Field name="district" label="District" list="machine-districts" placeholder="-- Select District --" disabled={!state}
          value={district} onChange={event => setDistrict(event.target.value)} />
        <Field key={state + district} name="city" label="City" list="machine-cities" disabled={!district} placeholder="-- Select City --" />
        <Field name="address" label="Address" textarea rows={2} />
        <div className="machine-wide"><Field name="location" label="Installation Address" textarea rows={2} /></div>
        <Field name="latitude" label="GPS Latitude" type="number" step="any" min="-90" max="90" placeholder="e.g. 19.0760" />
        <Field name="longitude" label="GPS Longitude" type="number" step="any" min="-180" max="180" placeholder="e.g. 72.8777" />
        <datalist id="machine-districts">{districts.map(value => <option key={value} value={value} />)}</datalist>
        <datalist id="machine-cities">{cities.map(value => <option key={value} value={value} />)}</datalist>
      </Section>
      <Section title="Timeline">
        <Field name="poDate" label="PO Date" type="date" />
        <Field name="dispatchDate" label="Dispatch Date" type="date" />
        <Field name="installed" label="Installation Date" type="date" />
      </Section>
      <Section title="Configuration & Pricing">
        <Field name="amount" label="Uses Amount (₹)" type="number" min=".01" max="100000" step=".01" defaultValue="5" required />
        <Field name="duration" label="Water Off After (s)" type="number" min="1" max="86400" required
          defaultValue={data.settings.duration} hint="Shower time included in one payment of the uses amount." />
      </Section>
      <Section title="Payment Modes Supported">
        <div className="machine-wide machine-payment-modes">{modes.map(mode => <label key={mode}>
          <input name="paymentModes" type="checkbox" value={mode} defaultChecked={['Coin Acceptor', 'UPI (QR Code)'].includes(mode)} /> {mode}
        </label>)}</div>
      </Section>
      {error && <p className="demo-error" role="alert">{error}</p>}
      <div className="demo-actions demo-modal-actions"><Btn disabled={busy} onClick={close}>Cancel</Btn>
        <Btn primary type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save Machine'}</Btn></div>
    </form>
  </Modal>
}
