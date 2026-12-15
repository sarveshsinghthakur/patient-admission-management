import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createPatient,
  deletePatient,
  dischargePatient,
  getOptions,
  getPatients,
  getStats,
  updatePatient,
} from './api.js'
import ConfirmDialog from './components/ConfirmDialog.jsx'
import { IconAlert, IconClose, IconPlus, IconSearch } from './components/Icons.jsx'
import PatientForm from './components/PatientForm.jsx'
import RegisterTable from './components/RegisterTable.jsx'

export default function App() {
  const [options, setOptions] = useState(null)
  const [stats, setStats] = useState(null)
  const [patients, setPatients] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [loading, setLoading] = useState(true)

  const [filters, setFilters] = useState({ ward: '', department: '', doctor: '' })
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  const [form, setForm] = useState(null) // { mode: 'add' | 'edit', patient? }
  const [confirming, setConfirming] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState(null)

  const returnFocusRef = useRef(null)

  // Debounce the name search so typing does not hammer the API.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadPatients = useCallback(async () => {
    try {
      const data = await getPatients({ ...filters, search })
      setPatients(data.patients)
      setLoadError(null)
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setLoading(false)
    }
  }, [filters, search])

  const loadStats = useCallback(async () => {
    try {
      setStats(await getStats())
    } catch {
      /* stats are secondary; the register shows the load error if it fails */
    }
  }, [])

  useEffect(() => {
    loadPatients()
  }, [loadPatients])

  useEffect(() => {
    ;(async () => {
      try {
        const data = await getOptions()
        setOptions(data)
      } catch (err) {
        setLoadError(err.message)
        setLoading(false)
      }
    })()
    loadStats()
  }, [loadStats])

  // Gate the page background while a dialog is open.
  useEffect(() => {
    const open = Boolean(form || confirming)
    document.documentElement.style.overflowY = open ? 'hidden' : ''
    return () => {
      document.documentElement.style.overflowY = ''
    }
  }, [form, confirming])

  // Failure toasts only: successful actions are already visible on screen.
  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(timer)
  }, [toast])

  const refresh = () => {
    loadPatients()
    loadStats()
  }

  const hasFilters = Boolean(search || filters.ward || filters.department || filters.doctor)

  const clearFilters = () => {
    setFilters({ ward: '', department: '', doctor: '' })
    setSearchInput('')
    setSearch('')
  }

  const openAdd = (event) => {
    returnFocusRef.current = event?.currentTarget ?? null
    setForm({ mode: 'add' })
  }

  const openEdit = (patient) => {
    returnFocusRef.current = document.activeElement
    setForm({ mode: 'edit', patient })
  }

  const closeForm = () => {
    setForm(null)
    returnFocusRef.current?.focus?.()
  }

  const submitForm = async (body) => {
    if (form.mode === 'edit') {
      await updatePatient(form.patient.id, body)
    } else {
      await createPatient(body)
    }
    closeForm()
    refresh()
  }

  const requestDelete = (patient) => {
    returnFocusRef.current = document.activeElement
    setConfirming(patient)
  }

  const closeConfirm = () => {
    setConfirming(null)
    returnFocusRef.current?.focus?.()
  }

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      await deletePatient(confirming.id)
      setConfirming(null)
      refresh()
    } catch (err) {
      setToast(err.message)
    } finally {
      setDeleting(false)
    }
  }

  const handleDischarge = async (patient) => {
    setBusyId(patient.id)
    try {
      await dischargePatient(patient.id)
      refresh()
    } catch (err) {
      setToast(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const filterSelect = (field, label, placeholder, list) => (
    <>
      <label className="visually-hidden" htmlFor={`filter-${field}`}>
        {label}
      </label>
      <select
        id={`filter-${field}`}
        value={filters[field]}
        onChange={(event) => setFilters((prev) => ({ ...prev, [field]: event.target.value }))}
      >
        <option value="">{placeholder}</option>
        {list.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </>
  )

  const showEmpty = !loading && patients !== null && patients.length === 0

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>

      <header className="topbar">
        <div className="container topbar__inner">
          <span className="wordmark">
            <span className="wordmark__mark" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            Ward Register
          </span>
        </div>
      </header>

      <main id="main" className="container page">
        <section className="head">
          <div className="head__text">
            <h1>Patients</h1>
            <p className="lead">Every admission in one register, searchable by ward, department and doctor.</p>
          </div>
          {stats && (
            <dl className="stats" aria-label="Patient counts">
              <div className="stats__cell">
                <dt>All patients</dt>
                <dd>{stats.total}</dd>
              </div>
              <div className="stats__cell">
                <dt>Admitted</dt>
                <dd>{stats.admitted}</dd>
              </div>
              <div className="stats__cell">
                <dt>Discharged</dt>
                <dd>{stats.discharged}</dd>
              </div>
            </dl>
          )}
        </section>

        <section className="toolbar" aria-label="Search and filters">
          <div className="toolbar__search">
            <IconSearch className="toolbar__search-icon" />
            <input
              type="search"
              id="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name"
              aria-label="Search patients by name"
            />
          </div>
          <div className="toolbar__filters">
            {options && filterSelect('ward', 'Ward', 'All wards', options.wards)}
            {options && filterSelect('department', 'Department', 'All departments', options.departments)}
            {options && filterSelect('doctor', 'Doctor', 'All doctors', options.doctors)}
          </div>
          <div className="toolbar__actions">
            {hasFilters && (
              <button type="button" className="btn btn--quiet" onClick={clearFilters}>
                Clear filters
              </button>
            )}
            <button type="button" className="btn btn--primary" onClick={openAdd} disabled={!options}>
              <IconPlus />
              Add patient
            </button>
          </div>
        </section>

        <section className="register" aria-label="Patient register" aria-busy={loading}>
          {loadError && (
            <div className="state" role="alert">
              <IconAlert />
              <div>
                <p className="state__title">Could not reach the server.</p>
                <p className="state__body">{loadError}</p>
              </div>
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() => {
                  setLoading(true)
                  refresh()
                }}
              >
                Try again
              </button>
            </div>
          )}

          {!loadError && loading && patients === null && (
            <p className="state state--plain" role="status">
              Loading patients…
            </p>
          )}

          {!loadError && showEmpty && (
            <div className="empty">
              <h2>{hasFilters ? 'No patients match these filters.' : 'No patients in the register yet.'}</h2>
              <p>
                {hasFilters
                  ? 'Try another ward, department, doctor or name.'
                  : 'Add the first patient to start the register.'}
              </p>
              {hasFilters ? (
                <button type="button" className="btn btn--quiet" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : (
                <button type="button" className="btn btn--quiet" onClick={openAdd}>
                  Add a patient
                </button>
              )}
            </div>
          )}

          {!loadError && patients !== null && patients.length > 0 && (
            <RegisterTable
              patients={patients}
              busyId={busyId}
              onEdit={openEdit}
              onDischarge={handleDischarge}
              onDelete={requestDelete}
            />
          )}
        </section>
      </main>

      <footer className="foot">
        <div className="container">
          <p>Sample records are seeded for demonstration.</p>
        </div>
      </footer>

      {options && form && (
        <PatientForm
          mode={form.mode}
          patient={form.patient}
          options={options}
          onSubmit={submitForm}
          onClose={closeForm}
        />
      )}

      {confirming && (
        <ConfirmDialog
          patient={confirming}
          submitting={deleting}
          onConfirm={confirmDelete}
          onClose={closeConfirm}
        />
      )}

      {toast && (
        <div className="toast" role="alert">
          <IconAlert />
          <span>{toast}</span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setToast(null)}
            aria-label="Dismiss message"
          >
            <IconClose />
          </button>
        </div>
      )}
    </>
  )
}
