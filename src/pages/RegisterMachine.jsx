import { useState } from 'react'
import toast from 'react-hot-toast'
import Modal from '../components/Modal.jsx'
import { Btn, Field, opts } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { devices } from '../services/demo.js'
import { clientDirectory, clientKey, projectFor } from '../services/selectors.js'

import { useIndiaLocations } from '../services/useIndiaLocations.js'

const modes = ['Free (Button)', 'Coin Acceptor', 'UPI (QR Code)']
function Section({ title, children }) {
  return <section><h4>{title}</h4><div className="demo-form-grid">{children}</div></section>
}

export default function RegisterMachine({ projectId, existing, close }) {
  const { data } = useDemo()
  const clients = clientDirectory(data).filter(row => row.status === 'Active')
  const project = projectFor(data, projectId)
  const [clientId, setClient] = useState(clients.find(row => clientKey(row.name) === clientKey(project?.client))?.id || '')
  const [state, setState] = useState(existing?.state || '')
  const [district, setDistrict] = useState(existing?.district || '')
  const savedCity = existing?.state === state && existing?.district === district ? existing.city : ''
  const withCurrent = (items, value) => opts(value && !items.includes(value) ? [value, ...items] : items)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const client = clients.find(row => row.id === clientId)
  const projects = data.projects.filter(row => row.status !== 'Archived' && client && clientKey(row.client) === clientKey(client.name))
  const { states, districts, cities } = useIndiaLocations(data, state, district)

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const values = Object.fromEntries(fields)
    for (const key of ['amount', 'latitude', 'longitude', 'duration']) {
      values[key] = values[key] === '' ? null : Number(values[key])
    }
    values.district ??= ''
    values.city ??= ''
    if (existing) {
      values.clientId = clientId
      values.projectId = existing.projectId
      for (const key of ['amount', 'duration']) {
        if (existing[key] == null && values[key] === project?.[key]) values[key] = null
      }
    }
    values.paymentModes = fields.getAll('paymentModes')
    setBusy(true)
    setError('')
    try {
      await devices.register(values, existing?.id)
      toast.success(existing ? 'Changes saved' : 'Machine registered')
      close()
    } catch (failure) {
      setError(failure.message || 'Unable to register machine.')
      setBusy(false)
    }
  }

  return <Modal isOpen title="Machine Details" className="demo-project-create demo-machine-create" onClose={busy ? undefined : close}>
    <form onSubmit={submit}>
      <Section title="Basic Information">
        <Field name="deviceId" defaultValue={existing?.deviceId ?? undefined} label="Machine ID" required />
        <Field name="status" defaultValue={existing?.status ?? undefined} label="Status" options={[['Active', 'Ready'], ['Inactive', 'Inactive']]} required />
        <Field name="clientId" label="Client Name" disabled={!!existing} required value={clientId} onChange={event => setClient(event.target.value)}
          options={[[ '', '-- Select Client --'], ...opts(clients)]} />
        <Field key={clientId} name="projectId" label="Project Name" disabled={!!existing} required defaultValue={projects.some(row => row.id === projectId) ? projectId : ''}
          options={[['', '-- Select Project --'], ...opts(projects)]} />
      </Section>
      <Section title="Location Details">
        <Field name="state" label="State" value={state} onChange={event => { setState(event.target.value); setDistrict('') }}
          options={[['', '-- Select State --'], ...withCurrent(states, state)]} />
        <Field name="district" label="District" options={[['', '-- Select District --'], ...withCurrent(districts, district)]} disabled={!state}
          value={district} onChange={event => setDistrict(event.target.value)} />
        <Field key={state + district} name="city" defaultValue={savedCity} label="City" disabled={!district} options={[['', '-- Select City --'], ...withCurrent(cities, savedCity)]} />
        <Field name="address" defaultValue={existing?.address ?? undefined} label="Address" textarea rows={2} />
        <div className="machine-wide"><Field name="location" defaultValue={existing?.location ?? undefined} label="Installation Address" textarea rows={2} /></div>
        <Field name="latitude" defaultValue={existing?.latitude ?? undefined} label="GPS Latitude" type="number" step="any" min="-90" max="90" placeholder="e.g. 19.0760" />
        <Field name="longitude" defaultValue={existing?.longitude ?? undefined} label="GPS Longitude" type="number" step="any" min="-180" max="180" placeholder="e.g. 72.8777" />
      </Section>
      <Section title="Timeline">
        <Field name="poDate" defaultValue={existing?.poDate ?? undefined} label="PO Date" type="date" />
        <Field name="dispatchDate" defaultValue={existing?.dispatchDate ?? undefined} label="Dispatch Date" type="date" />
        <Field name="installed" defaultValue={existing?.installed ?? undefined} label="Installation Date" type="date" />
      </Section>
      <Section title="Configuration & Pricing">
        <Field name="amount" label="Uses Amount (₹)" type="number" min=".01" max="100000" step=".01" defaultValue={existing ? existing.amount ?? project?.amount ?? "" : 5} required={!existing || existing.amount != null} />
        <Field name="duration" label="Water Off After (s)" type="number" min="1" max="86400" required={!existing || existing.duration != null}
          defaultValue={existing ? existing.duration ?? project?.duration ?? "" : data.settings.duration} hint="Shower time included in one payment of the uses amount." />
      </Section>
      <Section title="Payment Modes Supported">
        <div className="machine-wide machine-payment-modes">{modes.map(mode => <label key={mode}>
          <input name="paymentModes" type="checkbox" value={mode} defaultChecked={(existing ? existing.paymentModes || [] : ['Coin Acceptor', 'UPI (QR Code)']).includes(mode)} /> {mode}
        </label>)}</div>
      </Section>
      {error && <p className="demo-error" role="alert">{error}</p>}
      <div className="demo-actions demo-modal-actions"><Btn disabled={busy} onClick={close}>Cancel</Btn>
        <Btn primary type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save Machine'}</Btn></div>
    </form>
  </Modal>
}
