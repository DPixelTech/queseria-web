import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ETIQUETA_METODO_PAGO } from '../../utils/constants'
import { cantidad, crc, unidadCorta } from '../../utils/format'
import Icon from '../Icon'

const fechaHora = (valor) => {
  const d = valor ? new Date(valor) : new Date()
  return d.toLocaleString('es-CR', {
    day: 'numeric',
    month: 'numeric',
    year: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

// Comprobante de venta optimizado para impresora térmica (80 mm) y PDF en una sola hoja.
// Conserva importes originales si se consulta una venta histórica con IVA > 0, sin mostrar IVA en ventas nuevas.
export default function SaleReceiptModal({ sale, onClose }) {
  useEffect(() => {
    const alCerrar = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', alCerrar)
    return () => window.removeEventListener('keydown', alCerrar)
  }, [onClose])

  if (!sale) return null

  const esHistoricaConIva = (sale.iva ?? 0) > 0
  const metodo = ETIQUETA_METODO_PAGO[sale.metodoPago] || 'Efectivo'

  const imprimir = () => {
    document.body.classList.add('imprimiendo-comprobante')
    const limpiar = () => {
      document.body.classList.remove('imprimiendo-comprobante')
      window.removeEventListener('afterprint', limpiar)
    }
    window.addEventListener('afterprint', limpiar)
    window.print()
    // Respaldo por si el navegador no dispara afterprint en diálogo cancelado
    setTimeout(limpiar, 1500)
  }

  return createPortal(
    <div className="comprobante-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="comprobante-contenedor w-full max-w-sm rounded-2xl border border-linea2 bg-card p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="titulo-comprobante">
        <div className="no-imprimir mb-3 flex items-center justify-between border-b border-linea pb-3">
          <h2 id="titulo-comprobante" className="font-title text-base text-oro-claro">Comprobante de Venta</h2>
          <button type="button" className="boton-mini" onClick={onClose} aria-label="Cerrar comprobante"><Icon name="cerrar" size={14} /></button>
        </div>

        {/* Área imprimible: fondo blanco y tipografía limpia para ticket térmico y PDF en 1 hoja */}
        <article className="comprobante-ticket mx-auto w-full max-w-[300px] rounded-xl bg-white p-5 font-sans text-[12px] leading-snug text-black shadow-sm">
          <header className="text-center">
            <h3 className="text-lg font-extrabold tracking-wide text-black">LA QUESERÍA</h3>
            <p className="mt-0.5 text-[11px] font-medium text-neutral-700">Comprobante de venta</p>
            <p className="mt-0.5 text-[11px] font-semibold">Venta N.º {sale.numero}</p>
            <p className="mt-0.5 text-[11px] text-neutral-700">{fechaHora(sale.createdAt)}</p>
          </header>

          <hr className="my-3 border-0 border-t border-dashed border-neutral-400" />

          <div className="space-y-2">
            {(sale.productos || []).map((linea, idx) => (
              <div key={`${linea.producto || idx}-${idx}`}>
                <p className="font-bold text-black">{linea.nombre}</p>
                <div className="flex justify-between gap-2 text-[11px] text-neutral-800">
                  <span>{cantidad(linea.cantidad)} {unidadCorta(linea.unidad)} x {crc(linea.precioUnitario)}</span>
                  <span className="font-semibold tabular-nums">{crc(linea.subtotal)}</span>
                </div>
              </div>
            ))}
          </div>

          <hr className="my-3 border-0 border-t border-dashed border-neutral-400" />

          <div className="space-y-1 text-[11px]">
            {esHistoricaConIva && (
              <>
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="tabular-nums">{crc(sale.subtotal)}</span>
                </div>
                <div className="flex justify-between text-neutral-700">
                  <span>IVA (histórico):</span>
                  <span className="tabular-nums">{crc(sale.iva)}</span>
                </div>
              </>
            )}

            <div className="flex justify-between border-t border-neutral-800 pt-1.5 text-sm font-extrabold text-black">
              <span>TOTAL:</span>
              <span className="tabular-nums">{crc(sale.total)}</span>
            </div>

            <div className="flex justify-between pt-0.5">
              <span>Método de pago:</span>
              <span className="font-semibold">{metodo}</span>
            </div>
            {sale.referenciaPago && (
              <div className="flex justify-between">
                <span>Ref. / Voucher:</span>
                <span className="font-semibold">{sale.referenciaPago}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Recibido:</span>
              <span className="tabular-nums">{crc(sale.recibido)}</span>
            </div>
            <div className="flex justify-between">
              <span>Vuelto:</span>
              <span className="tabular-nums">{crc(sale.vuelto)}</span>
            </div>
          </div>

          <hr className="my-3 border-0 border-t border-dashed border-neutral-400" />

          <footer className="space-y-1 text-center text-[11px] text-neutral-800">
            <p>Cajero: {sale.usuarioNombre || 'Sistema'}</p>
            <p className="font-medium">¡Gracias por su compra!</p>
            <p>Vuelva pronto</p>
          </footer>
        </article>

        <div className="no-imprimir mt-4 flex justify-end gap-2">
          <button type="button" className="boton-suave" onClick={onClose}>Cerrar</button>
          <button type="button" className="boton-oro" onClick={imprimir}><Icon name="imprimir" size={14} />Imprimir / PDF</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
