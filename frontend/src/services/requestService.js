import { api } from './api'

export async function getRequests(params = {}) {
  const { data } = await api.get('/solicitudes', { params })
  return data
}

export async function createRequest(payload) {
  const { data } = await api.post('/solicitudes', payload)
  return data
}

export async function approveRequest(id) {
  const { data } = await api.post(`/solicitudes/${id}/aprobar`)
  return data
}

export async function rejectRequest(id, motivo = '') {
  const { data } = await api.post(`/solicitudes/${id}/rechazar`, { motivo })
  return data
}
