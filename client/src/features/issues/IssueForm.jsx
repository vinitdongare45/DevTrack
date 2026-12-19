import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Save } from 'lucide-react'
import { FormField } from '../../components/FormField'
import { issuePriorities, issueStatuses, validateIssueValues } from './issueSchemas'

const defaults = {
  title: '',
  description: '',
  status: 'open',
  priority: 'medium',
  assignee: '',
}

export function IssueForm({ initialIssue, onSubmit, submitLabel }) {
  const [values, setValues] = useState(initialIssue ? {
    title: initialIssue.title,
    description: initialIssue.description || '',
    status: initialIssue.status,
    priority: initialIssue.priority,
    assignee: initialIssue.assignee?._id || '',
  } : defaults)
  const [errors, setErrors] = useState({})
  const [requestError, setRequestError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()

  const update = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setErrors((current) => ({ ...current, [event.target.name]: '' }))
    setRequestError('')
    setSuccess('')
  }

  const submit = async (event) => {
    event.preventDefault()
    const parsed = validateIssueValues(values)
    if (!parsed.success) {
      setErrors(parsed.errors)
      return
    }

    setSaving(true)
    setRequestError('')
    try {
      const result = await onSubmit(parsed.data)
      setSuccess('Issue saved successfully.')
      navigate(`/issues/${result.data._id}`, { replace: true, state: { notice: 'Issue saved successfully.' } })
    } catch (error) {
      setRequestError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      {requestError && <div role="alert" className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"><AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0" />{requestError}</div>}
      {success && <p role="status" className="text-sm text-emerald-700">{success}</p>}
      <FormField id="title" name="title" label="Title" value={values.title} onChange={update} error={errors.title} maxLength={200} required />
      <FormField id="description" name="description" label="Description" as="textarea" rows={6} value={values.description} onChange={update} error={errors.description} maxLength={10000} hint={`${values.description.length}/10000 characters`} />
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="status" name="status" label="Status" as="select" value={values.status} onChange={update}>
          {issueStatuses.map((status) => <option value={status} key={status}>{status.replace('-', ' ')}</option>)}
        </FormField>
        <FormField id="priority" name="priority" label="Priority" as="select" value={values.priority} onChange={update}>
          {issuePriorities.map((priority) => <option value={priority} key={priority}>{priority}</option>)}
        </FormField>
      </div>
      <FormField
        id="assignee"
        name="assignee"
        label="Assignee user ID (optional)"
        value={values.assignee}
        onChange={update}
        error={errors.assignee}
        placeholder="24-character user ID"
        hint="This workspace has no user directory. Leave blank for unassigned, or enter a known user ID."
      />
      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
        <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
          <Save aria-hidden="true" className="h-4 w-4" />{saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
