import { useState } from 'react'
import logo from '../assets/logo.png'
import { Btn, Confirm, Field, Page, opts, run } from '../components/DemoUI.jsx'
import { useDemo } from '../context/DemoContext.jsx'
import { settings } from '../services/demo.js'

export default function Settings() {
  const { data } = useDemo()
  const [version, setVersion] = useState(0)
  return <SettingsForm key={version} initial={data.settings} users={data.users.filter(user => user.status === 'Active')} onReset={() => setVersion(version + 1)} />
}
function SettingsForm({ initial, users, onReset }) {
  const [values, setValues] = useState(initial)
  const [reset, setReset] = useState(false)
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light')
  const update = (key, value) => setValues(current => ({ ...current, [key]: value }))
  function save(event) {
    event.preventDefault()
    run(async () => {
      await settings.save({ ...values, amount: Number(values.amount), duration: Number(values.duration) })
      localStorage.setItem('theme', theme)
      document.documentElement.dataset.theme = theme
      window.dispatchEvent(new Event('amrut-theme'))
    }, 'Settings saved')
  }
  return <Page title="Settings" description="Manage company branding, display preferences, and demo defaults.">
    <form className="demo-section demo-stack" onSubmit={save}>
      <div className="demo-section-heading"><h3>Company information</h3><img className="demo-setting-logo" src={logo} alt="Company logo preview" /></div>
      <div className="demo-form-grid">
        <Field label="Company name" required value={values.company} onChange={event => update('company', event.target.value)} />
        <Field label="Display currency" options={opts(['INR', 'USD', 'EUR', 'GBP'])} value={values.currency} onChange={event => update('currency', event.target.value)} />
        <Field label="Date and time format" options={[[ 'en-IN', 'India' ], ['en-GB', 'United Kingdom'], ['en-US', 'United States']]}
          value={values.dateFormat} onChange={event => update('dateFormat', event.target.value)} />
        <Field label="Theme" options={[[ 'light', 'Light' ], ['dark', 'Dark']]} value={theme} onChange={event => setTheme(event.target.value)} />
        <Field label="Default payment amount for new projects" type="number" min="0.01" step="0.01" required value={values.amount} onChange={event => update('amount', event.target.value)} />
        <Field label="Default shower duration for new projects (seconds)" type="number" min="1" max="86400" required value={values.duration} onChange={event => update('duration', event.target.value)} />
        <Field label="Demo operator" options={[['', 'Default demo administrator'], ...users.map(user => [user.id, user.name + ' · ' + user.role])]}
          value={values.actorId} onChange={event => update('actorId', event.target.value)} />
      </div>
      <label className="demo-check"><input type="checkbox" checked={values.notifications} onChange={event => update('notifications', event.target.checked)} /> Flag new notifications as unread</label>
      <div className="demo-actions"><Btn primary type="submit">Save settings</Btn></div>
    </form>
    <section className="demo-section demo-stack"><h3>Demo data</h3><p>Restore the sample projects, Sthambhs, transactions, configuration, and activity in this browser.</p>
      <div><Btn onClick={() => setReset(true)}>Reset Demo Data</Btn></div>
    </section>
    {reset && <Confirm title="Reset Demo Data?" close={() => setReset(false)} action={async () => { await settings.reset(); onReset() }} success="Demo data restored">
      This removes demo records and changes made in this browser.
    </Confirm>}
  </Page>
}
