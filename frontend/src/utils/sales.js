// Los precios de venta (precioVenta) se usan directamente en el total (sin IVA operativo).
// El servidor vuelve a calcularlo igual desde la base de datos: nunca se confía en los totales del navegador.
export function calcularTotales(ticket, productos) {
  let suma = 0
  for (const linea of ticket) {
    const p = productos.find((x) => x._id === linea._id)
    if (!p) continue
    suma += p.precioVenta * linea.qty
  }
  const subtotal = Math.round(suma)
  return { subtotal, total: subtotal }
}
