import { api } from './api'

export async function getOpenCashRegister() {
  const { data } = await api.get('/cierres/abierta')
  return data
}

export async function openCashRegister(payload) {
  const { data } = await api.post('/cierres/abrir', payload)
  return data
}

export async function submitCashClose(id, payload) {
  const { data } = await api.post(`/cierres/${id}/enviar`, payload)
  return data
}

export async function getCashCloses(params = {}) {
  const { data } = await api.get('/cierres', { params })
  return data
}

export async function reviewCashClose(id, { decision, observacionAdmin }) {
  const { data } = await api.post(`/cierres/${id}/revisar`, { decision, observacionAdmin })
  return data
}
