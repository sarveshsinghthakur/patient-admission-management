// Frontend validation. The exact mirror of validation.py on the backend,
// which stays authoritative: server messages win and are shown per field.

const NAME_RE = /^[A-Za-z]+(?: [A-Za-z]+)*$/
const AGE_RE = /^\d+$/
const STATUSES = ['Admitted', 'Discharged']

// Today in IST, matching the backend, so a same-day admission is accepted
// no matter where the browser runs.
function todayIST() {
  const now = new Date()
  const ist = new Date(now.getTime() + (now.getTimezoneOffset() + 330) * 60000)
  const year = ist.getFullYear()
  const month = String(ist.getMonth() + 1).padStart(2, '0')
  const day = String(ist.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function validatePatient(values, options) {
  const errors = {}

  const name = (values.name || '').trim()
  if (!name) errors.name = 'Name is required.'
  else if (!NAME_RE.test(name)) errors.name = 'Name must contain letters only.'

  const rawAge = values.age
  if (rawAge === '' || rawAge === null || rawAge === undefined) {
    errors.age = 'Age is required.'
  } else {
    const age = Number(rawAge)
    if (!Number.isInteger(age) || age < 0 || age > 120) {
      errors.age = 'Age must be a whole number between 0 and 120.'
    }
  }

  const selects = [
    ['gender', 'Gender', 'genders'],
    ['ward', 'Ward', 'wards'],
    ['department', 'Department', 'departments'],
    ['doctor', 'Doctor', 'doctors'],
  ]
  for (const [field, label, listKey] of selects) {
    const value = values[field]
    if (!value) {
      errors[field] = `${label} is required.`
    } else if (options && options[listKey] && !options[listKey].includes(value)) {
      errors[field] = `${label} must be selected from the list.`
    }
  }

  const admission = values.admission_date
  if (!admission) {
    errors.admission_date = 'Admission date is required.'
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(admission) || Number.isNaN(Date.parse(admission))) {
    errors.admission_date = 'Admission date must be a valid date (YYYY-MM-DD).'
  } else if (admission > todayIST()) {
    errors.admission_date = 'Admission date cannot be a future date.'
  }

  const status = values.status || 'Admitted'
  if (!STATUSES.includes(status)) errors.status = 'Status must be Admitted or Discharged.'

  return errors
}
