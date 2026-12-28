import { useState } from 'react'
import { NavLink, useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Shield, Trash2, Users } from 'lucide-react'
import { Btn, Confirm, Field, IconAction, Page, RecordTable, SearchBox, col, opts, searchRows, useAddShortcut } from '../components/DemoUI.jsx'
import Modal from '../components/Modal.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { clients } from '../services/demo.js'
import { clientDirectory } from '../services/selectors.js'
import { OperationPanel } from './Operations.jsx'

import { useIndiaLocations } from '../services/useIndiaLocations.js'

function ClientForm({ initial, close, save }) {
  const { data } = useDemo()
  const [values, setValues] = useState({ type: '', state: '', district: '', city: '', ...initial })
  const [logoFile, setLogoFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { states, districts, cities } = useIndiaLocations(data, values.state, values.district)
  const update = (key, value) => setValues(current => ({ ...current, [key]: value }))

  async function imageData(file) {
    if (!file) return values.logo || ''
    if (!file.type.startsWith('image/')) throw new Error('Choose an image file for the client logo.')
    if (file.size > 2 * 1024 * 1024) throw new Error('Client logo must be 2 MB or smaller.')
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(new Error('Unable to read the client logo.'))
      reader.readAsDataURL(file)
    })
  }

  async function passwordCredential(password) {
    if (!password) return initial?.passwordCredential
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, key, 256)
    const toHex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
    return { algorithm: 'PBKDF2-SHA-256', iterations: 210000, salt: toHex(salt), hash: toHex(new Uint8Array(bits)) }
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (!logoFile && !values.logo) throw new Error('Client logo is required.')
      const [logo, passwordCredentialValue] = await Promise.all([imageData(logoFile), passwordCredential(values.password)])
      const { password, ...clientValues } = values
      await save({ ...clientValues, email: values.contactEmail || values.email || '', logo,
        passwordCredential: passwordCredentialValue })
      close()
    } catch (failure) {
      setError(failure.message || 'Unable to save client details.')
      setBusy(false)
    }
  }

  return <Modal isOpen title="Client Details" className="demo-project-create demo-client-create" onClose={busy ? undefined : close}>
    <form onSubmit={submit}>
      <section className="demo-client-form-section"><h4>Basic Information</h4><div className="demo-form-grid">
        <Field label="Client Logo" type="file" accept="image/*" required={!values.logo} onChange={event => setLogoFile(event.target.files?.[0] || null)} />
        {values.logo && <div className="demo-client-logo-preview"><img src={values.logo} alt="Client logo preview" /></div>}
        <Field label="Client Name" required value={values.name || ''} onChange={event => update('name', event.target.value)} />
        <Field label="Client Phone" type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10}
          title="Enter a 10-digit mobile number" required value={values.phone || ''}
          onChange={event => update('phone', event.target.value)} />
        <Field label="Client Address" textarea required value={values.address || ''}
          onChange={event => update('address', event.target.value)} />
        <Field label="Client Website" type="url" value={values.website || ''} onChange={event => update('website', event.target.value)} />
        <Field label="Client Type" required value={values.type || ''} options={[['', '-- Select Type --'], ...opts(['Government', 'Private', 'Individual', 'NGO', 'Organization'])]}
          onChange={event => update('type', event.target.value)} />
      </div></section>
      <section className="demo-client-form-section"><h4>Location Details</h4><div className="demo-form-grid">
        <Field label="State" required value={values.state || ''} options={[['', '-- Select State --'], ...opts(states)]}
          onChange={event => setValues(current => ({ ...current, state: event.target.value, district: '', city: '' }))} />
        <Field label="District" required disabled={!values.state} value={values.district || ''}
          options={[['', '-- Select District --'], ...opts(districts)]}
          onChange={event => setValues(current => ({ ...current, district: event.target.value, city: '' }))} />
        <Field label="City" required disabled={!values.district} value={values.city || ''}
          options={[['', '-- Select City --'], ...opts(cities)]}
          onChange={event => update('city', event.target.value)} />
      </div></section>
      <section className="demo-client-form-section"><h4>Contact Person Details</h4><div className="demo-form-grid">
        <Field label="Contact Name" value={values.contactName || ''} onChange={event => update('contactName', event.target.value)} />
        <Field label="Contact Mobile" type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10}
          placeholder="Optional (Defaults to Client Phone)" title="Enter a 10-digit mobile number"
          value={values.contactMobile || ''} onChange={event => update('contactMobile', event.target.value)} />
        <Field label="Contact Email" type="email" value={values.contactEmail || ''}
          onChange={event => update('contactEmail', event.target.value)} />
        <Field label="Password" type="password" required={!initial?.id} minLength={8} maxLength={10}
          placeholder={initial?.id ? 'Leave blank to keep current password' : '8–10 characters'} value={values.password || ''}
          onChange={event => update('password', event.target.value)} />
      </div></section>
      {error && <p className="demo-error" role="alert">{error}</p>}
      <div className="demo-actions demo-modal-actions"><Btn disabled={busy} onClick={close}>Cancel</Btn>
        <Btn primary type="submit" disabled={busy}>{busy ? 'Saving…' : 'Submit'}</Btn></div>
    </form>
  </Modal>
}

function Clients() {
  const { data } = useDemo()
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState(null)
  const [archive, setArchive] = useState(null)
  const [addShortcut, closeShortcut] = useAddShortcut()
  const directory = clientDirectory(data).filter(row => row.status !== 'Archived')
  const columns = [
    col('ID', row => directory.indexOf(row) + 1),
    col('Client name', 'name', value => <span className="demo-client-name">
      <span className="demo-client-avatar" aria-hidden="true">{value.charAt(0).toUpperCase()}</span><strong>{value}</strong>
    </span>),
    col('Phone', 'phone'), col('Location', row => [row.city, row.state].filter(Boolean).join(', ')),
    col('Type', 'type'), col('Email', 'email'),
  ]
  const rows = searchRows(directory, [columns[1], columns[3], columns[5]], search)
  return <div className="demo-stack">
    <div className="demo-reference-actions"><Btn primary onClick={() => setEditor({})}><Plus size={19} /> Add Client</Btn></div>
    <SearchBox label="Search clients" placeholder="Search clients by Name, Email, or City…" value={search} onChange={setSearch} />
    <RecordTable columns={columns} summary={['ID', 'Client name', 'Phone', 'Location', 'Type']} rows={rows} actions={row => <>
      <IconAction icon={Pencil} label={'Edit · ' + row.name} onClick={() => setEditor(row)} />
      <IconAction icon={Trash2} danger label={'Archive · ' + row.name} onClick={() => setArchive(row)} />
    </>} />
    {(editor || addShortcut) && <ClientForm initial={editor || {}} close={() => { setEditor(null); closeShortcut() }}
      save={values => clients.save(values, editor?.id)} />}
    {archive && <Confirm title="Archive this client?" close={() => setArchive(null)}
      action={() => clients.archive(archive.id)} success="Client archived">
      {archive.name} will be removed from the client list. Linked project records will be preserved.
    </Confirm>}
  </div>
}
export default function UserManagement() {
  const [params] = useSearchParams()
  const staff = params.get('tab') === 'staff'
  return <Page className="demo-reference-page" title={<><Users size={30} aria-hidden="true" /> User Management</>}
    description="Manage all system users, clients, and operations staff.">
    <nav className="demo-reference-tabs" aria-label="User management sections">
      <NavLink to="/users" aria-current={!staff ? 'page' : false} className={!staff ? 'is-current' : ''}><Users size={21} /> Clients</NavLink>
      <NavLink to="/users?tab=staff" aria-current={staff ? 'page' : false} className={staff ? 'is-current' : ''}>
        <Shield size={21} /> Operations Staff (Technicians)
      </NavLink>
    </nav>
    {staff ? <OperationPanel mode="users" directory /> : <Clients />}
  </Page>
}
