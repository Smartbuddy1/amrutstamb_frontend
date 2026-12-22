import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Pencil, Settings2 } from 'lucide-react'
import Modal from '../components/Modal.jsx'
import { Btn, Confirm, ExportButtons, Field, Filter, IconAction, Page, RecordTable, SearchBox, calendar, col,
  currency, exportOptions, opts, searchRows, useFilters } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { configuration } from '../services/demo.js'
import { effective, nameOf, projectFor, deviceFor } from '../services/selectors.js'

const scopes = ['Project default', 'Individual Sthambh', 'Entire project', 'Selected Sthambhs']
export function activityColumns(data) {
  return [col('Activity ID', 'id'), col('Project', row => nameOf(projectFor(data, row.projectId))),
    col('Amrut Sthambh', row => nameOf(deviceFor(data, row.deviceId))), col('Activity type', 'type'),
    col('Previous value', 'previous'), col('Updated value', 'updated'), col('Performed by', 'actor'),
    calendar('createdAt', 'Date and time'), col('Description', 'description')]
}
export function ConfigHistory({ field, projectId, deviceId }) {
  const { data } = useDemo()
  const [query, setQuery] = useState('')
  const columns = activityColumns(data)
  const rows = searchRows(data.activity.filter(row => row.field && (!field || field === row.field) &&
    (!projectId || projectId === row.projectId) && (!deviceId || deviceId === row.deviceId)), columns, query)
  return <section className="demo-section">
    <div className="demo-section-heading"><h3>Configuration history</h3>
      <ExportButtons title="Configuration history" columns={columns} rows={rows} options={exportOptions(data, { projectId, deviceId, field, query })} /></div>
    <div className="demo-filters"><SearchBox value={query} onChange={setQuery} /></div>
    <RecordTable columns={columns} rows={rows} />
  </section>
}
function ConfigEditor({ field, projectId, deviceId, close }) {
  const { data } = useDemo()
  const [project, setProject] = useState(projectId || data.projects[0]?.id || '')
  const [scope, setScope] = useState(deviceId ? scopes[1] : scopes[0])
  const [selected, setSelected] = useState(deviceId ? [deviceId] : [])
  const [unit, setUnit] = useState('Seconds')
  const [value, setValue] = useState('')
  const [inherit, setInherit] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const duration = field === 'duration'
  const devices = data.devices.filter(row => row.projectId === project)
  const requiresSelection = [scopes[1], scopes[3]].includes(scope)
  function onSubmit(event) {
    event.preventDefault()
    const converted = Number(value) * (duration && unit === 'Minutes' ? 60 : 1)
    setConfirm(inherit ? { value: null } : { value: duration ? Number(converted.toFixed(8)) : converted })
  }
  return <>
    <Modal isOpen title={duration ? 'Configure shower duration' : 'Configure payment amount'} onClose={close}>
      <form className="demo-stack" onSubmit={onSubmit}>
        <Filter label="Project" value={project} onChange={next => { setProject(next); setSelected([]) }} options={opts(data.projects)} />
        <Filter label="Configuration type" value={scope} onChange={next => {
          setScope(next); setInherit(false); setSelected(selected.slice(0, next === scopes[1] ? 1 : selected.length))
        }} options={opts(scopes)} />
        {requiresSelection && <Field label="Amrut Sthambh" multiple={scope === scopes[3]} required
          value={scope === scopes[3] ? selected : selected[0] || ''} options={scope === scopes[3] ? opts(devices) : [['', 'Select a Sthambh'], ...opts(devices)]}
          onChange={event => setSelected(Array.from(event.target.selectedOptions, option => option.value).filter(Boolean))} />}
        {scope !== scopes[0] && <label className="demo-check"><input type="checkbox" checked={inherit} onChange={event => setInherit(event.target.checked)} /> Reset to project default</label>}
        {!inherit && <div className="demo-form-grid">
          <Field label={duration ? 'New duration' : 'New payment amount (' + data.settings.currency + ')'} type="number" required
            min={duration ? unit === 'Minutes' ? 0.016666 : 1 : 0.01} step={duration ? unit === 'Minutes' ? 'any' : 1 : 0.01}
            value={value} onChange={event => setValue(event.target.value)} />
          {duration && <Filter label="Duration unit" value={unit} onChange={setUnit} options={opts(['Seconds', 'Minutes'])} />}
        </div>}
        <p>Changes take effect immediately for new demo transactions. Existing QR links stay valid.</p>
        <div className="demo-actions"><Btn onClick={close}>Cancel</Btn><Btn type="submit" primary>Save configuration</Btn></div>
      </form>
    </Modal>
    {confirm && <Confirm title="Apply configuration?" close={() => setConfirm(null)} action={async () => {
      await configuration.save(field, project, scope, selected, confirm.value)
      close()
    }} success="Configuration saved">
      {inherit ? 'Restore the project default for the selected scope.' : 'Apply ' + confirm.value + (duration ? ' seconds' : ' ' + data.settings.currency) + ' to ' + scope.toLowerCase() + '.'}
    </Confirm>}
  </>
}
export function ConfigurationPanel({ field, projectId, deviceId, withHistory = true }) {
  const { data } = useDemo()
  const [filters, change] = useFilters()
  const [editor, setEditor] = useState(null)
  const projectFilter = projectId || filters.projectId
  const duration = field === 'duration'
  const title = duration ? 'Shower duration configuration' : 'Payment configuration'
  const projectRows = data.projects.filter(row => !deviceId && (!projectFilter || projectFilter === row.id)).map(row => ({
    id: row.id, projectId: row.id, deviceId: '', value: row[field], type: scopes[0],
  }))
  const deviceRows = data.devices.filter(row => (!projectFilter || projectFilter === row.projectId) && (!deviceId || deviceId === row.id)).map(row => ({
    id: row.id, projectId: row.projectId, deviceId: row.id, value: effective(row, projectFor(data, row.projectId), field),
    type: row[field] == null ? 'Inherited' : 'Individual override',
  }))
  const items = [...projectRows, ...deviceRows].map(row => ({ ...row, last: data.activity.find(item =>
    item.field === field && item.projectId === row.projectId && (item.deviceId || '') === row.deviceId) }))
  const unit = duration ? 'Duration (seconds)' : 'Payment amount'
  const columns = [col('Project', row => nameOf(projectFor(data, row.projectId))), col('Amrut Sthambh', row => nameOf(deviceFor(data, row.deviceId))),
    duration ? col('Current ' + unit.toLowerCase(), 'value') : currency('Current payment amount', 'value', data.settings.currency),
    col('Configuration type', 'type'), col('Last updated by', row => row.last?.actor),
    col('Last updated / effective date', row => row.last ? new Date(row.last.createdAt) : null)]
  const rows = searchRows(items.filter(row => !filters.type || filters.type === row.type), columns, filters.query || '')
  return <div className="demo-stack">
    <div className="demo-section-heading"><h3>{title}</h3><div className="demo-actions">
      <Btn primary onClick={() => setEditor({ projectId: projectFilter, deviceId })}><Settings2 size={16} /> Configure / bulk update</Btn>
      <ExportButtons title={title} columns={columns} rows={rows} options={exportOptions(data, { ...filters, projectId: projectFilter, deviceId })} />
    </div></div>
    <div className="demo-filters"><SearchBox value={filters.query || ''} onChange={value => change('query', value)} />
      {!projectId && <Filter label="Project" value={filters.projectId} onChange={value => change('projectId', value)} options={[['', 'All projects'], ...opts(data.projects)]} />}
      <Filter label="Configuration type" value={filters.type} onChange={value => change('type', value)}
        options={[['', 'All types'], ...opts([scopes[0], 'Inherited', 'Individual override'])]} />
    </div>
    <RecordTable columns={columns} rows={rows} actions={row => <IconAction icon={Pencil} label={'Edit configuration · ' + row.id} onClick={() => setEditor(row)} />} />
    {withHistory && <ConfigHistory field={field} projectId={projectFilter} deviceId={deviceId} />}
    {editor && <ConfigEditor field={field} projectId={editor.projectId} deviceId={editor.deviceId} close={() => setEditor(null)} />}
  </div>
}
export default function Configuration() {
  const { kind } = useParams()
  return <Page title={kind === 'duration' ? 'Shower duration' : 'Payment configuration'}
    description="Manage project defaults, individual overrides, and bulk changes.">
    <ConfigurationPanel key={kind} field={kind === 'duration' ? 'duration' : 'amount'} />
  </Page>
}

