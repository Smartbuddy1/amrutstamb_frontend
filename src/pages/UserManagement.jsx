import { useState } from 'react'
import { NavLink, useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Shield, Trash2, Users } from 'lucide-react'
import { Btn, Confirm, IconAction, Page, RecordForm, RecordTable, SearchBox, col, opts, searchRows, useAddShortcut } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { clients } from '../services/demo.js'
import { clientDirectory } from '../services/selectors.js'
import { field, OperationPanel, select } from './Operations.jsx'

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
  const schema = [
    field('name', 'Client name', { required: true }),
    field('email', 'Email', { type: 'email' }),
    field('phone', 'Phone', { type: 'tel' }),
    field('city', 'City', { required: true }), field('state', 'State'),
    select('type', 'Type', opts(['Organization', 'Government', 'Private']), { required: true }),
  ]
  return <div className="demo-stack">
    <div className="demo-reference-actions"><Btn primary onClick={() => setEditor({ type: 'Organization' })}><Plus size={19} /> Add Client</Btn></div>
    <SearchBox label="Search clients" placeholder="Search clients by Name, Email, or City…" value={search} onChange={setSearch} />
    <RecordTable columns={columns} summary={['ID', 'Client name', 'Phone', 'Location', 'Type']} rows={rows} actions={row => <>
      <IconAction icon={Pencil} label={'Edit · ' + row.name} onClick={() => setEditor(row)} />
      <IconAction icon={Trash2} danger label={'Archive · ' + row.name} onClick={() => setArchive(row)} />
    </>} />
    {(editor || addShortcut) && <RecordForm title={editor?.id ? 'Edit Client' : 'Add Client'} schema={schema}
      initial={editor || { type: 'Organization' }} close={() => { setEditor(null); closeShortcut() }}
      save={values => clients.save(values, editor?.id)} success={editor?.id ? 'Client updated' : 'Client added'} />}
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
