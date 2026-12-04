import { useEffect, useState } from 'react'
import { useCapabilities } from '../../hooks/useCapabilities'
import { useCheckout } from '../../hooks/useCheckout'
import { useProducts } from '../../hooks/useProducts'
import { useTicket } from '../../hooks/useTicket'
import { METODOS_PAGO, UNIDADES_ENTERAS } from '../../utils/constants'
import { crc, unidadCorta } from '../../utils/format'
import { calcularTotales } from '../../utils/sales'
import Field from '../Field'
import Icon from '../Icon'

const nuevaClave = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `v-${Date.now()}-${Math.random().toString(36).slice(2)}`)

// Ticket de compra: líneas, total directo (sin IVA operativo), método de pago, monto recibido y vuelto.
export default function Ticket({ onCompleted }) {
  const { productos } = useProducts()
  const { ticket, cambiar, fijarCantidad } = useTicket()
  const { full } = useCapabilities()
  const cobrar = useCheckout()
  const [metodoPago, setMetodoPago] = useState('efectivo')
  const [referenciaPago, setReferenciaPago] = useState('')
  const [recibido, setRecibido] = useState('')
  const [error, setError] = useState('')
  const [procesando, setProcesando] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState(nuevaClave)

  const firmaTicket = ticket.map((l) => `${l._id}:${l.qty}`).join('|')
  useEffect(() => {
    setIdempotencyKey(nuevaClave())
    setError('')
  }, [firmaTicket])

  const t = calcularTotales(ticket, productos)
  const esEfectivo = metodoPago === 'efectivo'
  const dinero = esEfectivo ? (parseFloat(recibido) || 0) : t.total
  const diferencia = dinero - t.total
  const falta = ticket.length > 0 && esEfectivo && diferencia < 0

  const confirmar = async () => {
    setProcesando(true)
    const r = await cobrar(dinero, { metodoPago, referenciaPago: esEfectivo ? '' : referenciaPago.trim(), idempotencyKey })
    setProcesando(false)
    if (r.error) return setError(r.error)
    setRecibido(''); setReferenciaPago(''); setError(''); setMetodoPago('efectivo'); setIdempotencyKey(nuevaClave())
    if (r.venta && onCompleted) onCompleted(r.venta)
  }

  return (
    <div className="flex flex-col justify-between self-start rounded-2xl border border-linea bg-card p-5">
      <div>
        <h2 className="mb-4 font-title text-lg text-oro-claro">Ticket de Compra</h2>
        <div className="max-h-64 overflow-y-auto">
          {ticket.length === 0 && <p className="py-8 text-center font-mono text-xs text-tenue">Aún no hay productos en el ticket</p>}
          {ticket.map((linea) => {
            const p = productos.find((x) => x._id === linea._id)
            if (!p) return null
            return (
              <div key={linea._id} className="flex items-center justify-between gap-2 border-t border-linea py-2.5 first:border-t-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-titulo">{p.nombre}</p>
                  <span className="font-mono text-[10px] text-oro-claro">{crc(p.precioVenta)} / {unidadCorta(p.unidad)}</span>
                </div>
                <div className="flex items-center gap-1.5 font-mono">
                  <button type="button" className="boton-mini" onClick={() => cambiar(p._id, -1)} aria-label={`Quitar de ${p.nombre}`}><Icon name="menos" size={12} /></button>
                  <input
                    type="number"
                    min="0"
                    max={p.stock}
                    step={UNIDADES_ENTERAS.includes(p.unidad) ? '1' : '0.001'}
                    value={linea.qty}
                    onChange={(e) => fijarCantidad(p._id, e.target.value)}
                    aria-label={`Cantidad de ${p.nombre}`}
                    className="w-16 rounded border border-linea2 bg-campo px-1.5 py-0.5 text-center text-xs font-bold text-titulo focus:border-oro focus:outline-none"
                  />
                  <button type="button" className="boton-mini" onClick={() => cambiar(p._id, 1)} aria-label={`Agregar de ${p.nombre}`}><Icon name="mas" size={12} /></button>
                </div>
                <span className="w-20 text-right font-mono text-xs font-bold">{crc(p.precioVenta * linea.qty)}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-4 grid gap-3 border-t border-linea pt-4">
        <div className="flex justify-between font-mono text-base font-bold text-oro-claro"><span>TOTAL</span><span className="text-xl">{crc(t.total)}</span></div>

        <div>
          <span className="etiqueta">Método de pago</span>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Método de pago">
            {METODOS_PAGO.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={metodoPago === m.id}
                onClick={() => { setMetodoPago(m.id); setError('') }}
                className={`chip !rounded-lg text-center ${metodoPago === m.id ? 'activo' : ''}`}
              >
                {m.etiqueta}
              </button>
            ))}
          </div>
        </div>

        {esEfectivo ? (
          <>
            <Field id="monto-recibido" label="Monto Recibido" type="number" min="0" step="1" inputMode="numeric" value={recibido} onChange={(e) => setRecibido(e.target.value)} placeholder="Ej: 10000" />
            <div className={`flex justify-between rounded-lg border p-2.5 font-mono text-xs font-semibold ${falta ? 'border-oro/30 bg-oro/10 text-oro' : 'border-exito/30 bg-exito/10 text-exito'}`}>
              <span>{falta ? 'Falta por pagar' : 'Vuelto'}</span><span>{crc(falta ? -diferencia : Math.max(diferencia, 0))}</span>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <div className="flex justify-between rounded-lg border border-exito/30 bg-exito/10 p-2.5 font-mono text-xs font-semibold text-exito">
              <span>Pago exacto ({METODOS_PAGO.find((m) => m.id === metodoPago)?.etiqueta})</span>
              <span>{crc(t.total)}</span>
            </div>
            <Field
              id="referencia-pago"
              label="N.º de voucher / referencia (opcional)"
              value={referenciaPago}
              onChange={(e) => setReferenciaPago(e.target.value)}
              maxLength={80}
              placeholder={metodoPago === 'sinpe' ? 'Ej: SINPE-849201' : 'Ej: Auth 482910'}
            />
          </div>
        )}

        <p role="alert" className="error-texto">{error}</p>
        <button type="button" className="boton-degradado" disabled={!ticket.length || (esEfectivo && diferencia < 0) || procesando} onClick={confirmar}>
          {procesando ? 'Registrando…' : full ? 'CONFIRMAR Y REGISTRAR VENTA' : 'CONFIRMAR VENTA Y DESCONTAR STOCK'}
        </button>
        {!full && <p className="font-mono text-[10px] text-tenue">Descuenta el stock en la base de datos. El historial de ventas necesita la extensión del backend.</p>}
      </div>
    </div>
  )
}
