import { useCallback, useState } from 'react'
import DataState from '../components/DataState'
import Icon from '../components/Icon'
import Modal from '../components/Modal'
import PosItem from '../components/pos/PosItem'
import SaleReceiptModal from '../components/pos/SaleReceiptModal'
import Ticket from '../components/pos/Ticket'
import VoucherModal from '../components/VoucherModal'
import { useCapabilities } from '../hooks/useCapabilities'
import { useProducts } from '../hooks/useProducts'
import { useTicket } from '../hooks/useTicket'
import { useToast } from '../hooks/useToast'
import { getSales, uploadSaleVoucher } from '../services/salesService'
import { ETIQUETA_METODO_PAGO } from '../utils/constants'
import { crc, norm } from '../utils/format'

// Punto de venta: productos reales a la izquierda y el ticket a la derecha.
export default function Pos() {
  const { productos, cargando, error, cargar } = useProducts()
  const { agregar } = useTicket()
  const { full } = useCapabilities()
  const { toast } = useToast()
  const [busqueda, setBusqueda] = useState('')
  const [comprobante, setComprobante] = useState(null)
  const [voucherVenta, setVoucherVenta] = useState(null)
  const [historialAbierto, setHistorialAbierto] = useState(false)
  const [ventas, setVentas] = useState([])
  const [cargandoVentas, setCargandoVentas] = useState(false)
  const [errorVentas, setErrorVentas] = useState('')

  const q = norm(busqueda.trim())
  const lista = productos.filter((p) => !q || norm(`${p.nombre} ${p.codigo}`).includes(q))

  const abrirHistorial = useCallback(async () => {
    setHistorialAbierto(true)
    setCargandoVentas(true)
    setErrorVentas('')
    try {
      setVentas(await getSales({ limite: 20 }))
    } catch (err) {
      setErrorVentas(err.message)
    } finally {
      setCargandoVentas(false)
    }
  }, [])

  const adjuntarVoucherVenta = async (venta, e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      return toast('Solo se aceptan comprobantes JPG, PNG, WebP o PDF.', 'error')
    }
    if (file.size > 5 * 1024 * 1024) return toast('El comprobante supera el límite de 5 MB.', 'error')
    try {
      const actualizada = await uploadSaleVoucher(venta._id, file)
      setVentas((prev) => prev.map((v) => (v._id === actualizada._id ? actualizada : v)))
      toast(`Voucher adjuntado a la venta #${actualizada.numero}`)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-title text-2xl font-bold text-titulo">Punto de Venta y Caja</h1>
        {full && (
          <button type="button" className="boton-suave" onClick={abrirHistorial}>
            <Icon name="imprimir" size={14} />Ventas recientes
          </button>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <input type="search" className="campo campo-grande" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar producto para el ticket…" aria-label="Buscar producto en caja" />
          <DataState loading={cargando} error={error} onRetry={cargar} label="Cargando productos…">
            <div className="grid max-h-[550px] gap-3 overflow-y-auto sm:grid-cols-2">
              {lista.map((p) => <PosItem key={p._id} product={p} onAdd={agregar} />)}
              {lista.length === 0 && <p className="col-span-full py-8 text-center font-mono text-xs text-apagado">{productos.length ? 'Sin resultados.' : 'Todavía no hay productos en la base de datos.'}</p>}
            </div>
          </DataState>
        </div>
        <Ticket onCompleted={setComprobante} />
      </div>

      {comprobante && <SaleReceiptModal sale={comprobante} onClose={() => setComprobante(null)} />}

      {historialAbierto && (
        <Modal title="Ventas Recientes (Reimprimir Comprobante)" onClose={() => setHistorialAbierto(false)} wide>
          <DataState loading={cargandoVentas} error={errorVentas} onRetry={abrirHistorial} label="Cargando ventas recientes…">
            <div className="tabla-caja">
              <div className="overflow-x-auto">
                <table className="tabla">
                  <thead>
                    <tr><th>N.º</th><th>Fecha</th><th>Cajero</th><th>Pago</th><th className="text-right">Total</th><th className="text-right">Comprobante</th></tr>
                  </thead>
                  <tbody>
                    {ventas.length === 0 && <tr><td colSpan={6} className="!py-6 text-center text-tenue">No hay ventas registradas todavía.</td></tr>}
                    {ventas.map((v) => (
                      <tr key={v._id}>
                        <td className="font-bold text-oro-claro">#{v.numero}</td>
                        <td className="text-apagado">{new Date(v.createdAt).toLocaleString('es-CR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                        <td>{v.usuarioNombre || 'Sistema'}</td>
                        <td className="text-apagado">{ETIQUETA_METODO_PAGO[v.metodoPago] || 'Efectivo'}</td>
                        <td className="text-right font-bold text-titulo">{crc(v.total)}</td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            <button type="button" className="boton-accion" onClick={() => { setHistorialAbierto(false); setComprobante(v) }}>
                              <Icon name="imprimir" size={12} />Ticket
                            </button>
                            {v.comprobante?.url && (
                              <button type="button" className="boton-accion" onClick={() => setVoucherVenta({ voucher: v.comprobante, title: `Voucher Venta #${v.numero}` })}>
                                <Icon name="imagen" size={12} />Voucher
                              </button>
                            )}
                            <label className="boton-accion cursor-pointer">
                              <span>{v.comprobante?.url ? 'Cambiar' : 'Adjuntar'}</span>
                              <input type="file" className="hidden" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => adjuntarVoucherVenta(v, e)} />
                            </label>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </DataState>
        </Modal>
      )}

      {voucherVenta && <VoucherModal voucher={voucherVenta.voucher} title={voucherVenta.title} onClose={() => setVoucherVenta(null)} />}
    </section>
  )
}
