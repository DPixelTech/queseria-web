import { api } from './api'

export async function getNotifications() {
  const { data } = await api.get('/notificaciones')
  return data
}

export async function markNotificationRead(id) {
  const { data } = await api.patch(`/notificaciones/${id}/leer`)
  return data
}

export async function markAllNotificationsRead() {
  const { data } = await api.patch('/notificaciones/leer-todas')
  return data
}
