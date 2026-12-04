import { useCallback, useEffect, useState } from 'react'
import DataState from '../components/DataState'
import Field from '../components/Field'
import Icon from '../components/Icon'
import { useAuth } from '../hooks/useAuth'
import { useProducts } from '../hooks/useProducts'
import { useToast } from '../hooks/useToast'
import { approveRequest, createRequest, getRequests, rejectRequest } from '../services/requestService'
import { CATEGORIAS_SUGERIDAS, ETIQUETA_UNIDAD, UNIDADES } from '../utils/constants'
import { cantidad, crc, fechaCorta, norm, unidadCorta } from '../utils/format'

const VACIO = {
  nombre: '',
  categoria: '',
  presentacion: '',
  unidad: 'unidades',
  cantidad: '1',
  precioVenta: '',
  descripcion: '',
}

const ESTADO_CLASE = {
  pendiente: 'estado-bajo',
  aprobada: 'estado-normal',
  rechazada: 'estado-crit',
}

export default function ProductRequests() {
  const { esAdmin } = useAuth()
  const { categorias: delBackend, cargar: recargarProductos } = useProducts()
  const { toast } = useToast()

  const [solicitudes, setSolicitudes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('todas')

  const [f, setF] = useState(VACIO)
  const [enviando, setEnviando] = useState(false)
  const [errorForm, setErrorForm] = useState('')
  const [procesandoId, setProcesandoId] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const params = filtroEstado !== 'todas' ? { estado: filtroEstado } : {}
      setSolicitudes(await getRequests(params))
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }, [filtroEstado])

  useEffect(() => { cargar() }, [cargar])

  const categorias = (() => {
    const vistas = new Map()
    for (const c of [...delBackend, ...CATEGORIAS_SUGERIDAS]) {
      if (c && !vistas.has(norm(c))) vistas.set(norm(c), c)
    }
    return [...vistas.values()].sort((a, b) => a.localeCompare(b, 'es'))
  })()

  const cambiar = (campo) => (e) => setF((prev) => ({ ...prev, [campo]: e.target.value }))

  const enviar = async (e) => {
    e.preventDefault()
    setErrorForm('')
    setEnviando(true)
    try {
      const creada = await createRequest({
        nombre: f.nombre.trim(),
        categoria: f.categoria || 'Sin categoria',
        presentacion: f.presentacion.trim(),
        unidad: f.unidad,
        cantidad: f.cantidad === '' ? 0 : Number(f.cantidad),
        precioVenta: Number(f.precioVenta),
        descripcion: f.descripcion.trim(),
      })
      setSolicitudes((prev) => [creada, ...prev])
      setF(VACIO)
      toast('Solicitud enviada al administrador para revisión')
    } catch (err) {
      setErrorForm(err.message)
    } finally {
      setEnviando(false)
    }
  }

  const aprobar = async (s) => {
    setProcesandoId(s._id)
    try {
      const actualizada = await approveRequest(s._id)
      setSolicitudes((prev) => prev.map((x) => (x._id === actualizada._id ? actualizada : x)))
      await recargarProductos()
      toast(`Producto "${s.nombre}" aprobado e incorporado al inventario`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setProcesandoId('')
    }
  }

  const rechazar = async (s) => {
    const motivo = window.prompt(`Motivo del rechazo para "${s.nombre}" (opcional):`, '')
    if (motivo === null) return
    setProcesandoId(s._id)
    try {
      const actualizada = await rejectRequest(s._id, motivo)
      setSolicitudes((prev) => prev.map((x) => (x._id === actualizada._id ? actualizada : x)))
      toast(`Solicitud de "${s.nombre}" rechazada`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setProcesandoId('')
    }
  }

  return (
    <section className="space-y-8">
      <div>
        <h1 className="font-title text-2xl font-bold text-titulo">
          {esAdmin ? 'Solicitudes de Nuevos Productos' : 'Solicitar Nuevo Producto'}
        </h1>
        <p className="mt-1 text-xs text-apagado">
          {esAdmin
            ? 'Revisa, aprueba o rechaza las solicitudes enviadas por el personal antes de incorporarlas al inventario definitivo.'
            : 'Envía una solicitud al administrador para incorporar un nuevo producto. No se agregará al inventario hasta ser aprobado.'}
        </p>
      </div>

      {!esAdmin && (
        <form onSubmit={enviar} className="tarjeta space-y-4 p-5">
          <h2 className="font-title text-lg text-oro-claro">Nueva Solicitud de Producto</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field id="s-nombre" label="Nombre del Producto" value={f.nombre} onChange={cambiar('nombre')} required maxLength={120} placeholder="Ej: Pan Baguette Artesanal" />
            <Field id="s-presentacion" label="Presentación / Contenido neto (opcional)" value={f.presentacion} onChange={cambiar('presentacion')} maxLength={60} placeholder="Ej: 500g, 1L, 6 unidades" />
            <Field id="s-categoria" label="Categoría">
              <select id="s-categoria" className="campo" value={f.categoria} onChange={cambiar('categoria')}>
                <option value="">Sin categoría</option>
                {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field id="s-unidad" label="Unidad de medida">
              <select id="s-unidad" className="campo" value={f.unidad} onChange={cambiar('unidad')}>
                {UNIDADES.map((u) => <option key={u} value={u}>{ETIQUETA_UNIDAD[u] ?? u}</option>)}
              </select>
            </Field>
            <Field
              id="s-cantidad"
              label={f.unidad === 'g' ? 'Cantidad / Peso en gramos' : f.unidad === 'kg' ? 'Cantidad / Peso en kilogramos (kg)' : 'Cantidad inicial'}
              type="number"
              min="0"
              step="any"
              value={f.cantidad}
              onChange={cambiar('cantidad')}
              placeholder={f.unidad === 'g' ? 'Ej: 500' : f.unidad === 'kg' ? 'Ej: 0.500' : 'Ej: 10'}
            />
            <Field id="s-precio" label="Precio de venta (₡)" type="number" min="0" step="1" value={f.precioVenta} onChange={cambiar('precioVenta')} required placeholder="Ej: 1500" />
          </div>
          <Field id="s-desc" label="Descripción">
            <textarea id="s-desc" rows={2} className="campo" value={f.descripcion} onChange={cambiar('descripcion')} maxLength={500} placeholder="Detalles, presentación o proveedor sugerido…" />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="alert" className="error-texto">{errorForm}</p>
            <button type="submit" className="boton-oro" disabled={enviando}>
              <Icon name="mas" size={14} />{enviando ? 'Enviando solicitud…' : 'Enviar Solicitud'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-title text-lg font-bold text-titulo">
            {esAdmin ? 'Bandeja de Solicitudes' : 'Mis Solicitudes'}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {['todas', 'pendiente', 'aprobada', 'rechazada'].map((est) => (
              <button
                key={est}
                type="button"
                className={`chip ${filtroEstado === est ? 'activo' : ''}`}
                onClick={() => setFiltroEstado(est)}
              >
                {est === 'todas' ? 'Todas' : est.charAt(0).toUpperCase() + est.slice(1) + 's'}
              </button>
            ))}
          </div>
        </div>

        <DataState loading={cargando} error={error} onRetry={cargar} label="Cargando solicitudes…">
          <div className="tabla-caja">
            <div className="overflow-x-auto">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Producto</th>
                    <th>Solicitante</th>
                    <th className="text-right">Cant.</th>
                    <th className="text-right">Precio</th>
                    <th>Estado</th>
                    {esAdmin && <th className="text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {solicitudes.length === 0 && (
                    <tr><td colSpan={esAdmin ? 7 : 6} className="!py-8 text-center text-tenue">No hay solicitudes en este estado.</td></tr>
                  )}
                  {solicitudes.map((s) => (
                    <tr key={s._id}>
                      <td className="text-apagado">{fechaCorta(s.fechaSolicitud || s.createdAt)}</td>
                      <td className="min-w-52">
                        <b className="text-titulo">{s.nombre}</b>
                        <span className="mt-0.5 block text-[10px] text-tenue">
                          {s.codigo || 'Sin código'} · {s.categoria}
                        </span>
                        {s.descripcion && <span className="mt-0.5 block text-[10px] text-apagado">{s.descripcion}</span>}
                      </td>
                      <td className="text-apagado">{s.solicitadoPorNombre}</td>
                      <td className="text-right">{cantidad(s.cantidad)} {unidadCorta(s.unidad)}</td>
                      <td className="text-right font-bold text-oro-claro">{crc(s.precioVenta)}</td>
                      <td>
                        <span className={`estado ${ESTADO_CLASE[s.estado] || 'estado-neutro'}`}>
                          {s.estado.toUpperCase()}
                        </span>
                        {s.revisadoPorNombre && (
                          <span className="mt-1 block text-[10px] text-tenue">
                            Por {s.revisadoPorNombre}{s.motivoRechazo ? `: ${s.motivoRechazo}` : ''}
                          </span>
                        )}
                      </td>
                      {esAdmin && (
                        <td className="text-right">
                          {s.estado === 'pendiente' ? (
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                className="boton-accion"
                                disabled={procesandoId === s._id}
                                onClick={() => aprobar(s)}
                              >
                                <Icon name="check" size={12} />Aprobar
                              </button>
                              <button
                                type="button"
                                className="boton-accion peligro"
                                disabled={procesandoId === s._id}
                                onClick={() => rechazar(s)}
                              >
                                <Icon name="cerrar" size={12} />Rechazar
                              </button>
                            </div>
                          ) : (
                            <span className="text-[10px] text-tenue">Resuelta</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </DataState>
      </div>
    </section>
  )
}
