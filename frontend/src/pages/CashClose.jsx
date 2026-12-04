import { useCallback, useEffect, useState } from 'react'
import DataState from '../components/DataState'
import Field from '../components/Field'
import Icon from '../components/Icon'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import {
  getCashCloses,
  getOpenCashRegister,
  openCashRegister,
  reviewCashClose,
  submitCashClose,
} from '../services/cashCloseService'
import { crc, fechaCorta } from '../utils/format'

const ESTADO_CLASE = {
  abierta: 'estado-neutro',
  enviado: 'estado-bajo',
  aprobado: 'estado-normal',
  observado: 'estado-crit',
}

export default function CashClose() {
  const { usuario, esAdmin } = useAuth()
  const { toast } = useToast()
  const puedeFiltrarEmpleado = esAdmin || usuario?.rol === 'jefe'

  const [caja, setCaja] = useState(null)
  const [cierres, setCierres] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  // Formulario apertura
  const [montoInicial, setMontoInicial] = useState('')
  const [obsApertura, setObsApertura] = useState('')
  const [abriendo, setAbriendo] = useState(false)

  // Formulario cierre
  const [entradas, setEntradas] = useState('0')
  const [salidas, setSalidas] = useState('0')
  const [gastos, setGastos] = useState('0')
  const [contado, setContado] = useState('')
  const [obsCierre, setObsCierre] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [errorForm, setErrorForm] = useState('')

  // Filtros de historial
  const [filtroEstado, setFiltroEstado] = useState('')
  const [filtroFecha, setFiltroFecha] = useState('')
  const [filtroEmpleado, setFiltroEmpleado] = useState('')
  const [revisandoId, setRevisandoId] = useState('')

  const cargarTodo = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const params = {}
      if (filtroEstado) params.estado = filtroEstado
      if (filtroFecha) params.fecha = filtroFecha
      if (puedeFiltrarEmpleado && filtroEmpleado.trim()) params.empleado = filtroEmpleado.trim()

      const [abierta, lista] = await Promise.all([
        getOpenCashRegister(),
        getCashCloses(params),
      ])
      setCaja(abierta)
      setCierres(lista)
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }, [filtroEstado, filtroFecha, filtroEmpleado, puedeFiltrarEmpleado])

  useEffect(() => { cargarTodo() }, [cargarTodo])

  const abrir = async (e) => {
    e.preventDefault()
    setErrorForm('')
    setAbriendo(true)
    try {
      const nueva = await openCashRegister({ montoInicial: Number(montoInicial), observaciones: obsApertura })
      setCaja({ ...nueva, cantidadVentas: 0, ventasTotal: 0, ventasEfectivo: 0, ventasSinpe: 0, ventasTarjeta: 0 })
      setMontoInicial('')
      setObsApertura('')
      toast(`Caja #${nueva.numero} abierta correctamente`)
    } catch (err) {
      setErrorForm(err.message)
    } finally {
      setAbriendo(false)
    }
  }

  const efectivoEsperado = caja
    ? Math.round(
        (caja.montoInicial || 0) +
          (caja.ventasEfectivo || 0) +
          (Number(entradas) || 0) -
          (Number(salidas) || 0) -
          (Number(gastos) || 0),
      )
    : 0
  const efectivoContadoNum = contado === '' ? 0 : Number(contado) || 0
  const diferencia = Math.round(efectivoContadoNum - efectivoEsperado)

  const enviar = async (e) => {
    e.preventDefault()
    if (!caja) return
    if (!window.confirm('¿Confirmas cerrar y enviar la caja al administrador? Después de enviarla no podrás modificarla.')) {
      return
    }
    setErrorForm('')
    setEnviando(true)
    try {
      const cerrado = await submitCashClose(caja._id, {
        entradasEfectivo: Number(entradas) || 0,
        salidasEfectivo: Number(salidas) || 0,
        gastosAutorizados: Number(gastos) || 0,
        efectivoContado: efectivoContadoNum,
        observaciones: obsCierre,
      })
      setCaja(null)
      setCierres((prev) => [cerrado, ...prev])
      setEntradas('0'); setSalidas('0'); setGastos('0'); setContado(''); setObsCierre('')
      toast(`Cierre #${cerrado.numero} enviado al administrador`)
    } catch (err) {
      setErrorForm(err.message)
    } finally {
      setEnviando(false)
    }
  }

  const revisar = async (cierre, decision) => {
    let observacionAdmin = ''
    if (decision === 'observado') {
      const txt = window.prompt(`Escribe la observación para el cierre #${cierre.numero}:`, '')
      if (txt === null) return
      observacionAdmin = txt
    }
    setRevisandoId(cierre._id)
    try {
      const actualizado = await reviewCashClose(cierre._id, { decision, observacionAdmin })
      setCierres((prev) => prev.map((x) => (x._id === actualizado._id ? actualizado : x)))
      toast(`Cierre #${actualizado.numero} marcado como ${decision}`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setRevisandoId('')
    }
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-title text-2xl font-bold text-titulo">Apertura y Cierre de Caja</h1>
          <p className="mt-1 text-xs text-apagado">Calcula tus ventas reales por método de pago, registra movimientos de efectivo y envía tu cierre al administrador.</p>
        </div>
        <button type="button" className="boton-suave" onClick={cargarTodo}>Actualizar</button>
      </div>

      <DataState loading={cargando} error={error} onRetry={cargarTodo} label="Cargando información de caja…">
        {!caja ? (
          <form onSubmit={abrir} className="tarjeta space-y-4 p-5">
            <h2 className="font-title text-lg text-oro-claro">Abrir Turno de Caja</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="caja-inicial" label="Monto Inicial en Caja (₡)" type="number" min="0" step="1" value={montoInicial} onChange={(e) => setMontoInicial(e.target.value)} required placeholder="Ej: 25000" />
              <Field id="caja-obs-ap" label="Observaciones de apertura (opcional)" value={obsApertura} onChange={(e) => setObsApertura(e.target.value)} maxLength={400} placeholder="Fondo de cambio, turno mañana…" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="alert" className="error-texto">{errorForm}</p>
              <button type="submit" className="boton-oro" disabled={abriendo}>
                <Icon name="mas" size={14} />{abriendo ? 'Abriendo caja…' : 'Abrir Caja'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={enviar} className="tarjeta space-y-5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-linea pb-3">
              <div>
                <h2 className="font-title text-lg text-oro-claro">Caja Abierta #{caja.numero}</h2>
                <p className="font-mono text-[11px] text-apagado">
                  Abierta el {new Date(caja.fechaApertura).toLocaleString('es-CR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · {caja.cantidadVentas} venta(s) registrada(s)
                </p>
              </div>
              <span className="estado estado-normal">TURNO ACTIVO</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="metrica"><span className="metrica-etiqueta">Monto inicial</span><div className="metrica-valor !text-xl">{crc(caja.montoInicial)}</div></div>
              <div className="metrica"><span className="metrica-etiqueta">Ventas del turno</span><div className="metrica-valor !text-xl text-oro-claro">{crc(caja.ventasTotal)}</div></div>
              <div className="metrica"><span className="metrica-etiqueta">Efectivo</span><div className="metrica-valor !text-xl text-exito">{crc(caja.ventasEfectivo)}</div></div>
              <div className="metrica"><span className="metrica-etiqueta">SINPE Móvil</span><div className="metrica-valor !text-xl">{crc(caja.ventasSinpe)}</div></div>
              <div className="metrica"><span className="metrica-etiqueta">Tarjeta</span><div className="metrica-valor !text-xl">{crc(caja.ventasTarjeta)}</div></div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field id="c-entradas" label="Entradas de efectivo (₡)" type="number" min="0" step="1" value={entradas} onChange={(e) => setEntradas(e.target.value)} />
              <Field id="c-salidas" label="Salidas de efectivo (₡)" type="number" min="0" step="1" value={salidas} onChange={(e) => setSalidas(e.target.value)} />
              <Field id="c-gastos" label="Gastos autorizados (₡)" type="number" min="0" step="1" value={gastos} onChange={(e) => setGastos(e.target.value)} />
              <Field id="c-contado" label="Efectivo contado (₡)" type="number" min="0" step="1" value={contado} onChange={(e) => setContado(e.target.value)} required placeholder="Ej: 45000" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-linea2 bg-campo/60 p-3 font-mono text-xs">
                <span className="text-apagado">Efectivo esperado en caja: </span>
                <strong className="text-base text-titulo">{crc(efectivoEsperado)}</strong>
              </div>
              <div className={`rounded-xl border p-3 font-mono text-xs ${diferencia === 0 ? 'border-exito/30 bg-exito/10 text-exito' : diferencia > 0 ? 'border-oro/30 bg-oro/10 text-oro-claro' : 'border-peligro/30 bg-peligro/10 text-peligro'}`}>
                <span>{diferencia === 0 ? 'Caja cuadrada: ' : diferencia > 0 ? 'Sobrante: ' : 'Faltante: '}</span>
                <strong className="text-base">{crc(diferencia)}</strong>
              </div>
            </div>

            <Field id="c-obs" label="Observaciones del cierre">
              <textarea id="c-obs" rows={2} className="campo" value={obsCierre} onChange={(e) => setObsCierre(e.target.value)} maxLength={400} placeholder="Novedades del turno, billetes dañados, detalle de gastos…" />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linea pt-3">
              <p role="alert" className="error-texto">{errorForm}</p>
              <button type="submit" className="boton-degradado !w-auto px-6" disabled={enviando}>
                {enviando ? 'Enviando cierre…' : 'Cerrar y Enviar al Administrador'}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-title text-lg font-bold text-titulo">Historial de Cierres de Caja</h2>
            <div className="flex flex-wrap gap-2">
              {puedeFiltrarEmpleado && (
                <input type="search" className="campo !w-auto" value={filtroEmpleado} onChange={(e) => setFiltroEmpleado(e.target.value)} placeholder="Filtrar empleado…" aria-label="Filtrar por empleado" />
              )}
              <input type="date" className="campo !w-auto" value={filtroFecha} onChange={(e) => setFiltroFecha(e.target.value)} aria-label="Filtrar por fecha" />
              <select className="campo !w-auto" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} aria-label="Filtrar por estado">
                <option value="">Todos los estados</option>
                <option value="enviado">Enviados</option>
                <option value="aprobado">Aprobados</option>
                <option value="observado">Observados</option>
              </select>
            </div>
          </div>

          <div className="tabla-caja">
            <div className="overflow-x-auto">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Fecha</th>
                    <th>Empleado</th>
                    <th className="text-right">Ventas</th>
                    <th className="text-right">Esperado</th>
                    <th className="text-right">Contado</th>
                    <th className="text-right">Dif.</th>
                    <th>Estado</th>
                    {esAdmin && <th className="text-right">Revisión</th>}
                  </tr>
                </thead>
                <tbody>
                  {cierres.length === 0 && (
                    <tr><td colSpan={esAdmin ? 9 : 8} className="!py-8 text-center text-tenue">No hay cierres registrados con esos filtros.</td></tr>
                  )}
                  {cierres.map((c) => (
                    <tr key={c._id}>
                      <td className="font-bold text-oro-claro">#{c.numero}</td>
                      <td className="whitespace-nowrap text-apagado">{fechaCorta(c.fechaCierre || c.fechaApertura)}</td>
                      <td>
                        <b className="text-titulo">{c.usuarioNombre}</b>
                        <span className="mt-0.5 block text-[10px] text-tenue">
                          Efec {crc(c.ventasEfectivo)} · SINPE {crc(c.ventasSinpe)} · Tarj {crc(c.ventasTarjeta)}
                        </span>
                      </td>
                      <td className="text-right font-bold text-oro-claro">{crc(c.ventasTotal)}</td>
                      <td className="text-right">{crc(c.efectivoEsperado)}</td>
                      <td className="text-right font-bold text-titulo">{crc(c.efectivoContado)}</td>
                      <td className={`text-right font-bold ${c.diferencia === 0 ? 'text-exito' : c.diferencia > 0 ? 'text-oro-claro' : 'text-peligro'}`}>
                        {c.diferencia > 0 ? '+' : ''}{crc(c.diferencia)}
                      </td>
                      <td>
                        <span className={`estado ${ESTADO_CLASE[c.estado] || 'estado-neutro'}`}>{c.estado.toUpperCase()}</span>
                        {c.revisadoPorNombre && (
                          <span className="mt-1 block text-[10px] text-tenue">
                            {c.revisadoPorNombre}{c.observacionAdmin ? `: ${c.observacionAdmin}` : ''}
                          </span>
                        )}
                      </td>
                      {esAdmin && (
                        <td className="text-right">
                          {['enviado', 'observado'].includes(c.estado) ? (
                            <div className="flex justify-end gap-1">
                              <button type="button" className="boton-accion" disabled={revisandoId === c._id} onClick={() => revisar(c, 'aprobado')}>
                                <Icon name="check" size={12} />Aprobar
                              </button>
                              <button type="button" className="boton-accion peligro" disabled={revisandoId === c._id} onClick={() => revisar(c, 'observado')}>
                                Observar
                              </button>
                            </div>
                          ) : (
                            <span className="text-[10px] text-tenue">{c.estado === 'aprobado' ? 'Aprobado' : 'En turno'}</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </DataState>
    </section>
  )
}
