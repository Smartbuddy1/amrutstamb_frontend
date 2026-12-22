import { useState } from 'react'
import toast from 'react-hot-toast'
import Modal from '../components/Modal.jsx'
import { Btn, Field } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { devices } from '../services/demo.js'
import { canLinkPcb, projectFor } from '../services/selectors.js'

export default function AssignPcb({ machine, close }) {
  const { data } = useDemo()
  const [link, setLink] = useState(true)
  const [search, setSearch] = useState('')
  const [targetId, setTargetId] = useState('')
  const [newId, setNewId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const query = search.trim().toLowerCase()
  const targets = data.devices.filter(row => canLinkPcb(data, row)).map(row => {
    const project = projectFor(data, row.projectId)
    return [row.id, [row.deviceId, project.client, project.name].join(' · ')]
  }).filter(([, label]) => label.toLowerCase().includes(query))
  const selected = targets.some(([id]) => id === targetId) ? targetId : ''

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await devices.changePcb(machine.id, machine.deviceId, link ? { targetId: selected } : { newId })
      toast.success(link ? 'PCB linked to machine' : 'PCB ID updated')
      close()
    } catch (failure) {
      setError(failure.message || 'Unable to update PCB.')
      setBusy(false)
    }
  }
  function changeMode(next) {
    setLink(next)
    setError('')
  }
  return <Modal isOpen title="Change / Link PCB Hardware ID" className="demo-project-create demo-pcb-dialog" onClose={busy ? undefined : close}>
    <form onSubmit={submit}>
      <Field label="Current PCB ID" value={machine.deviceId} readOnly hint="Current ID of the physical PCB in the database." />
      <div className="pcb-modes" role="group" aria-label="PCB action">
        <Btn primary={link} aria-pressed={link} disabled={busy} onClick={() => changeMode(true)}>Link to Existing (QR) Machine</Btn>
        <Btn primary={!link} aria-pressed={!link} disabled={busy} onClick={() => changeMode(false)}>Enter Brand New ID</Btn>
      </div>
      {link ? <>
        <Field label="Search Pre-Registered Machine" type="search" value={search} onChange={event => setSearch(event.target.value)}
          placeholder="Search ID, Client, or Project (e.g. SBE2T50)..." />
        <Field label="Select Target Machine ID" required value={selected} onChange={event => setTargetId(event.target.value)}
          options={[[ '', targets.length ? '-- Select Machine (' + targets.length + ') --' : 'No matching machines'], ...targets]} />
      </> : <Field label="New PCB ID" required value={newId} onChange={event => setNewId(event.target.value)} placeholder="Enter new PCB hardware ID" />}
      {error && <p className="demo-error" role="alert">{error}</p>}
      <div className="demo-actions demo-modal-actions"><Btn onClick={close} disabled={busy}>Cancel</Btn>
        <Btn primary type="submit" disabled={busy}>{busy ? 'Saving…' : link ? 'Link PCB & Send Command' : 'Change PCB ID'}</Btn></div>
    </form>
  </Modal>
}
