import { api } from './api'

export async function getPurchases(params = {}) {
  const { data } = await api.get('/compras', { params })
  return data
}

export async function createPurchase({
  proveedor,
  numeroFactura,
  fechaCompra,
  metodoPago,
  items,
  notas,
  archivo,
  idempotencyKey,
}) {
  if (archivo) {
    const form = new FormData()
    form.append('proveedor', proveedor)
    form.append('numeroFactura', numeroFactura || '')
    if (fechaCompra) form.append('fechaCompra', fechaCompra)
    form.append('metodoPago', metodoPago)
    form.append('items', JSON.stringify(items))
    form.append('notas', notas || '')
    if (idempotencyKey) form.append('idempotencyKey', idempotencyKey)
    form.append('comprobante', archivo)
    const { data } = await api.post('/compras', form)
    return data
  }
  const { data } = await api.post('/compras', {
    proveedor,
    numeroFactura,
    fechaCompra,
    metodoPago,
    items,
    notas,
    idempotencyKey,
  })
  return data
}

export async function uploadPurchaseVoucher(id, archivo) {
  const form = new FormData()
  form.append('comprobante', archivo)
  const { data } = await api.post(`/compras/${id}/comprobante`, form)
  return data
}
