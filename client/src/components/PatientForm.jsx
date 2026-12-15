import { useEffect, useRef, useState } from 'react'
import { validatePatient } from '../validation.js'
import { IconClose } from './Icons.jsx'

const EMPTY = {
  name: '',
  age: '',
  gender: '',
  ward: '',
  department: '',
  doctor: '',
  admission_date: '',
  status: 'Admitted',
}

function todayIST() {
  const now = new Date()
  const ist = new Date(now.getTime() + (now.getTimezoneOffset() + 330) * 60000)
  return `${ist.getFullYear()}-${String(ist.getMonth() + 1).padStart(2, '0')}-${String(ist.getDate()).padStart(2, '0')}`
}

function Field({ label, name, error, children }) {
  const helpId = `${name}-help`
  return (
    <div className={`field${error ? ' field--invalid' : ''}`}>
      <label htmlFor={name}>{label}</label>
      {children(error ? { 'aria-invalid': true, 'aria-describedby': helpId } : { 'aria-describedby': helpId })}
      <p className="field__help" id={helpId} aria-live="polite">
        {error || ''}
      </p>
    </div>
  )
}

export default function PatientForm({ mode, patient, options, onSubmit, onClose }) {
  const [values, setValues] = useState(() =>
    patient ? { ...patient, age: String(patient.age) } : EMPTY,
  )
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const dialogRef = useRef(null)
  const firstFieldRef = useRef(null)

  useEffect(() => {
    firstFieldRef.current?.focus()
  }, [])

  const focusField = (name) => {
    dialogRef.current?.querySelector(`[name="${name}"]`)?.focus()
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key === 'Tab') {
      const focusable = dialogRef.current?.querySelectorAll(
        'button, input, select, textarea, [href], [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable || focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  const set = (field) => (event) => {
    const next = { ...values, [field]: event.target.value }
    setValues(next)
    if (errors[field]) {
      const found = validatePatient(next, options)
      setErrors((prev) => ({ ...prev, [field]: found[field] }))
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError(null)
    const found = validatePatient(values, options)
    setErrors(found)
    const firstError = Object.keys(found)[0]
    if (firstError) {
      focusField(firstError)
      return
    }
    setSubmitting(true)
    try {
      await onSubmit({ ...values, age: Number(values.age) })
    } catch (err) {
      if (err.errors) {
        setErrors(err.errors)
        focusField(Object.keys(err.errors)[0])
      } else {
        setFormError(err.message)
      }
      setSubmitting(false)
    }
  }

  const select = (field, label, list, placeholder) => (
    <Field label={label} name={field} error={errors[field]}>
      {(aria) => (
        <select id={field} name={field} value={values[field]} onChange={set(field)} {...aria}>
          <option value="">{placeholder}</option>
          {list.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      )}
    </Field>
  )

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-title"
        onKeyDown={handleKeyDown}
        ref={dialogRef}
      >
        <div className="dialog__head">
          <h2 id="form-title">{mode === 'edit' ? 'Edit patient' : 'Add patient'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <IconClose />
          </button>
        </div>

        <form className="form" onSubmit={handleSubmit} noValidate>
          <div className="form__grid">
            <Field label="Name" name="name" error={errors.name}>
              {(aria) => (
                <input
                  ref={firstFieldRef}
                  type="text"
                  name="name"
                  id="name"
                  autoComplete="off"
                  spellCheck="false"
                  value={values.name}
                  onChange={set('name')}
                  {...aria}
                />
              )}
            </Field>

            <Field label="Age" name="age" error={errors.age}>
              {(aria) => (
                <input
                  type="number"
                  name="age"
                  id="age"
                  min="0"
                  max="120"
                  inputMode="numeric"
                  value={values.age}
                  onChange={set('age')}
                  {...aria}
                />
              )}
            </Field>

            {select('gender', 'Gender', options.genders, 'Select gender')}
            {select('ward', 'Ward', options.wards, 'Select ward')}
            {select('department', 'Department', options.departments, 'Select department')}
            {select('doctor', 'Doctor', options.doctors, 'Select doctor')}

            <Field label="Admission date" name="admission_date" error={errors.admission_date}>
              {(aria) => (
                <input
                  type="date"
                  name="admission_date"
                  id="admission_date"
                  max={todayIST()}
                  value={values.admission_date}
                  onChange={set('admission_date')}
                  {...aria}
                />
              )}
            </Field>

            <Field label="Status" name="status" error={errors.status}>
              {(aria) => (
                <select id="status" name="status" value={values.status} onChange={set('status')} {...aria}>
                  {options.statuses.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>

          <p className="form__error" role="alert">
            {formError || ''}
          </p>

          <div className="form__actions">
            <button type="button" className="btn btn--quiet" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={submitting} aria-busy={submitting}>
              {submitting ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Add patient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
