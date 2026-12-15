// Thin API client. In production the frontend and backend share one origin
// (Vercel), in dev the Vite proxy forwards /api to Python on :8000.

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  let data = null
  try {
    data = await response.json()
  } catch {
    /* empty body */
  }
  if (!response.ok) {
    const error = new Error((data && data.detail) || `Request failed (${response.status})`)
    error.status = response.status
    error.errors = (data && data.errors) || null
    throw error
  }
  return data
}

export function getOptions() {
  return request('/api/options')
}

export function getStats() {
  return request('/api/patients/stats')
}

export function getPatients(filters = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value)
  }
  const query = params.toString()
  return request(`/api/patients${query ? `?${query}` : ''}`)
}

export function createPatient(body) {
  return request('/api/patients', { method: 'POST', body: JSON.stringify(body) })
}

export function updatePatient(id, body) {
  return request(`/api/patients/${id}`, { method: 'PUT', body: JSON.stringify(body) })
}

export function dischargePatient(id) {
  return request(`/api/patients/${id}/discharge`, { method: 'PATCH' })
}

export function deletePatient(id) {
  return request(`/api/patients/${id}`, { method: 'DELETE' })
}
