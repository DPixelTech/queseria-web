import { useCallback, useEffect, useState } from 'react'
import DataState from '../components/DataState'
import Field from '../components/Field'
import Icon from '../components/Icon'
import VoucherModal from '../components/VoucherModal'
import { useProducts } from '../hooks/useProducts'
import { useToast } from '../hooks/useToast'
import { createPurchase, getPurchases, uploadPurchaseVoucher } from '../services/purchaseService'
import { crc, fechaCorta, unidadCorta } from '../utils/format'

const FORMATOS_VOUCHER = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const MAX_BYTES = 5 * 1024 * 1024
const nuevaClave = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `c-${Date.now()}-${Math.random().toString(36).slice(2)}`)

export default function Purchases() {
  const { productos, cargar: recargarProductos } = useProducts()
  const { toast } = useToast()

  const [compras, setCompras] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [buscar, setBuscar] = useState('')

  const [proveedor, setProveedor] = useState('')
  const [numeroFactura, setNumeroFactura] = useState('')
  const [fechaCompra, setFechaCompra] = useState(() => new Date().toISOString().slice(0, 10))
  const [metodoPago, setMetodoPago] = useState('efectivo')
  const [notas, setNotas] = useState('')
  const [lineas, setLineas] = useState([{ producto: '', cantidad: '1', costoUnitario: '' }])
  const [archivo, setArchivo] = useState(null)
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState(nuevaClave)
  const [visor, setVisor] = useState(null)

  const cargarCompras = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      setCompras(await getPurchases({ limite: 50 }))
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => { cargarCompras() }, [cargarCompras])

  const validarArchivo = (file) => {
    if (!file) return ''
    if (!FORMATOS_VOUCHER.includes(file.type)) return 'Solo se aceptan comprobantes JPG, PNG, WebP o PDF.'
    if (file.size > MAX_BYTES) return 'El comprobante supera el límite de 5 MB.'
    return ''
  }

  const elegirArchivo = (e) => {
    const file = e.target.files?.[0] || null
    const err = validarArchivo(file)
    if (err) {
      setErrorForm(err)
      e.target.value = ''
      setArchivo(null)
      return
    }
    setErrorForm('')
    setArchivo(file)
  }

  const cambiarLinea = (idx, campo, valor) => {
    setLineas((prev) => prev.map((l, i) => {
      if (i !== idx) return l
      if (campo === 'producto') {
        const prod = productos.find((p) => p._id === valor)
        return { ...l, producto: valor, costoUnitario: prod ? String(prod.precioCompra ?? 0) : l.costoUnitario }
      }
      return { ...l, [campo]: valor }
    }))
  }

  const totalCalculado = Math.round(
    lineas.reduce((acc, l) => acc + (Number(l.cantidad) || 0) * (Number(l.costoUnitario) || 0), 0),
  )

  const registrar = async (e) => {
    e.preventDefault()
    setErrorForm('')
    const itemsValidos = lineas
      .filter((l) => l.producto)
      .map((l) => ({ producto: l.producto, cantidad: Number(l.cantidad), costoUnitario: Number(l.costoUnitario) }))

    if (!proveedor.trim()) return setErrorForm('Ingresa el nombre del proveedor.')
    if (!itemsValidos.length) return setErrorForm('Agrega al menos un producto a la compra.')

    setGuardando(true)
    try {
      const nueva = await createPurchase({
        proveedor: proveedor.trim(),
        numeroFactura: numeroFactura.trim(),
        fechaCompra,
        metodoPago,
        items: itemsValidos,
        notas: notas.trim(),
        archivo,
        idempotencyKey,
      })
      setCompras((prev) => [nueva, ...prev])
      await recargarProductos()
      setProveedor('')
      setNumeroFactura('')
      setNotas('')
      setArchivo(null)
      setLineas([{ producto: '', cantidad: '1', costoUnitario: '' }])
      setIdempotencyKey(nuevaClave())
      toast(`Compra #${nueva.numero} registrada y stock actualizado`)
    } catch (err) {
      setErrorForm(err.message)
    } finally {
      setGuardando(false)
    }
  }

  const adjuntarDespues = async (compra, e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const err = validarArchivo(file)
    if (err) return toast(err, 'error')
    try {
      const actualizada = await uploadPurchaseVoucher(compra._id, file)
      setCompras((prev) => prev.map((c) => (c._id === actualizada._id ? actualizada : c)))
      toast(`Comprobante adjuntado a la compra #${actualizada.numero}`)
    } catch (err2) {
      toast(err2.message, 'error')
    }
  }

  const filtradas = compras.filter((c) => {
    const q = buscar.trim().toLowerCase()
    if (!q) return true
    return (c.proveedor || '').toLowerCase().includes(q) || (c.numeroFactura || '').toLowerCase().includes(q) || String(c.numero).includes(q)
  })

  return (
    <section className="space-y-8">
      <div>
        <h1 className="font-title text-2xl font-bold text-titulo">Compras y Comprobantes</h1>
        <p className="mt-1 text-xs text-apagado">Registra compras a proveedores, actualiza existencias automáticamente y respalda cada operación con su voucher.</p>
      </div>

      <form onSubmit={registrar} className="tarjeta space-y-4 p-5">
        <h2 className="font-title text-lg text-oro-claro">Registrar Nueva Compra</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field id="c-prov" label="Proveedor" value={proveedor} onChange={(e) => setProveedor(e.target.value)} required placeholder="Ej: Lácteos del Valle" />
          <Field id="c-fact" label="N.º Factura / Recibo" value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} placeholder="Ej: FAC-0192" />
          <Field id="c-fecha" label="Fecha de compra" type="date" value={fechaCompra} onChange={(e) => setFechaCompra(e.target.value)} required />
          <Field id="c-pago" label="Método de pago">
            <select id="c-pago" className="campo" value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)}>
              <option value="efectivo">Efectivo</option>
              <option value="sinpe">SINPE Móvil</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="transferencia">Transferencia</option>
            </select>
          </Field>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="etiqueta !mb-0">Productos de la compra</span>
            <button type="button" className="boton-accion" onClick={() => setLineas((prev) => [...prev, { producto: '', cantidad: '1', costoUnitario: '' }])}>
              <Icon name="mas" size={12} />Agregar línea
            </button>
          </div>
          {lineas.map((l, idx) => {
            const prod = productos.find((p) => p._id === l.producto)
            return (
              <div key={idx} className="grid gap-2 rounded-lg border border-linea2 bg-campo/40 p-2.5 sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-5">
                  <label className="etiqueta" htmlFor={`c-prod-${idx}`}>Producto</label>
                  <select id={`c-prod-${idx}`} className="campo" value={l.producto} onChange={(e) => cambiarLinea(idx, 'producto', e.target.value)} required>
                    <option value="">Selecciona un producto…</option>
                    {productos.map((p) => <option key={p._id} value={p._id}>{p.nombre} ({unidadCorta(p.unidad)})</option>)}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <Field id={`c-cant-${idx}`} label={`Cantidad (${prod ? unidadCorta(prod.unidad) : 'un.'})`} type="number" min="0.001" step="any" value={l.cantidad} onChange={(e) => cambiarLinea(idx, 'cantidad', e.target.value)} required />
                </div>
                <div className="sm:col-span-3">
                  <Field id={`c-costo-${idx}`} label="Costo unitario (₡)" type="number" min="0" step="any" value={l.costoUnitario} onChange={(e) => cambiarLinea(idx, 'costoUnitario', e.target.value)} required />
                </div>
                <div className="flex justify-end sm:col-span-1">
                  {lineas.length > 1 && (
                    <button type="button" className="boton-accion peligro" onClick={() => setLineas((prev) => prev.filter((_, i) => i !== idx))} aria-label="Quitar línea">
                      <Icon name="papelera" size={12} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="etiqueta" htmlFor="c-voucher">Comprobante / Voucher (JPG, PNG, WebP o PDF, máx. 5 MB)</label>
            <input id="c-voucher" type="file" className="campo" accept={FORMATOS_VOUCHER.join(',')} onChange={elegirArchivo} />
            {archivo && <p className="mt-1 font-mono text-[10px] text-exito">Adjunto listo: {archivo.name}</p>}
          </div>
          <Field id="c-notas" label="Observaciones (opcional)" value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={300} placeholder="Detalles de entrega o factura…" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linea pt-3">
          <p className="font-mono text-sm font-bold text-oro-claro">Total de compra: {crc(totalCalculado)}</p>
          <button type="submit" className="boton-oro" disabled={guardando}>
            {guardando ? 'Registrando compra…' : 'Registrar Compra e Ingresar Stock'}
          </button>
        </div>
        <p role="alert" className="error-texto">{errorForm}</p>
      </form>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-title text-lg font-bold text-titulo">Historial de Compras</h2>
          <input type="search" className="campo max-w-xs" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por proveedor, factura o #…" aria-label="Buscar compras" />
        </div>
        <DataState loading={cargando} error={error} onRetry={cargarCompras} label="Cargando compras…">
          <div className="tabla-caja">
            <div className="overflow-x-auto">
              <table className="tabla">
                <thead>
                  <tr><th>#</th><th>Fecha</th><th>Proveedor / Factura</th><th>Productos</th><th className="text-right">Total</th><th className="text-right">Comprobante</th></tr>
                </thead>
                <tbody>
                  {filtradas.length === 0 && <tr><td colSpan={6} className="!py-8 text-center text-tenue">No hay compras registradas.</td></tr>}
                  {filtradas.map((c) => (
                    <tr key={c._id}>
                      <td className="font-bold text-oro-claro">#{c.numero}</td>
                      <td className="text-apagado">{fechaCorta(c.fechaCompra || c.createdAt)}</td>
                      <td>
                        <b className="text-titulo">{c.proveedor}</b>
                        <span className="mt-0.5 block text-[10px] text-tenue">{c.numeroFactura ? `Factura: ${c.numeroFactura}` : 'Sin factura'} · {c.usuarioNombre}</span>
                      </td>
                      <td className="text-apagado">{c.productos?.length || 0} ítem(s)</td>
                      <td className="text-right font-bold text-titulo">{crc(c.total)}</td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1.5">
                          {c.comprobante?.url && (
                            <button type="button" className="boton-accion" onClick={() => setVisor({ voucher: c.comprobante, title: `Comprobante Compra #${c.numero}` })}>
                              <Icon name="imagen" size={12} />Ver voucher
                            </button>
                          )}
                          <label className="boton-accion cursor-pointer">
                            <span>{c.comprobante?.url ? 'Reemplazar' : 'Adjuntar'}</span>
                            <input type="file" className="hidden" accept={FORMATOS_VOUCHER.join(',')} onChange={(e) => adjuntarDespues(c, e)} />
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
      </div>

      {visor && <VoucherModal voucher={visor.voucher} title={visor.title} onClose={() => setVisor(null)} />}
    </section>
  )
}
