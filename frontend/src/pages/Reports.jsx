import { useEffect, useMemo, useState } from 'react'
import DataState from '../components/DataState'
import Icon from '../components/Icon'
import DailyDetail from '../components/reports/DailyDetail'
import InventoryReport from '../components/reports/InventoryReport'
import KpiCards from '../components/reports/KpiCards'
import ProfitRanking from '../components/reports/ProfitRanking'
import SalesByProduct from '../components/reports/SalesByProduct'
import UnitsComparison from '../components/reports/UnitsComparison'
import { useAuth } from '../hooks/useAuth'
import { useCapabilities } from '../hooks/useCapabilities'
import { useProducts } from '../hooks/useProducts'
import { getReport } from '../services/reportService'
import { cantidad, crc, etiquetaMes, etiquetaSemana, fechaCorta, ultimosMeses, ultimasSemanas, unidadCorta } from '../utils/format'
import { descargarCsv, filasDelReporte } from '../utils/reports'

const MESES = ultimosMeses(12)
const SEMANAS = ultimasSemanas(12)

const COLUMNAS_CSV = [
  { titulo: 'Producto', valor: (f) => f.nombre }, { titulo: 'Código', valor: (f) => f.codigo }, { titulo: 'Categoría', valor: (f) => f.categoria },
  { titulo: 'Unidad', valor: (f) => f.unidad }, { titulo: 'Unidades ingresadas', valor: (f) => f.ingresadas }, { titulo: 'Unidades vendidas', valor: (f) => f.vendidas },
  { titulo: 'Rotación (%)', valor: (f) => (f.ingresadas > 0 ? Math.round((f.vendidas / f.ingresadas) * 100) : '') }, { titulo: 'Ventas (CRC)', valor: (f) => f.ingresos },
  { titulo: 'Costo (CRC)', valor: (f) => f.costo }, { titulo: 'Ganancia (CRC)', valor: (f) => f.ganancia }, { titulo: 'Margen real (%)', valor: (f) => f.margenReal },
]

function Seccion({ titulo, nota, children }) {
  return (
    <div className="space-y-3 break-inside-avoid">
      <div><h2 className="font-title text-lg font-bold text-oro-claro">{titulo}</h2>{nota && <p className="mt-1 text-xs text-apagado">{nota}</p>}</div>
      {children}
    </div>
  )
}

// REPORTES INTEGRALES: ventas, rentabilidad, inventario actual/agotados/stock bajo, mermas, movimientos y cierres de caja.
export default function Reports() {
  const { usuario } = useAuth()
  const { full } = useCapabilities()
  const { productos, cargando: cargandoProductos, error: errorProductos, cargar } = useProducts()
  const [periodo, setPeriodo] = useState('mensual')
  const [mes, setMes] = useState(MESES[0])
  const [semana, setSemana] = useState(SEMANAS[0])
  const [vista, setVista] = useState('ventas')
  const [reporte, setReporte] = useState(null)
  const [cargando, setCargando] = useState(full)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!full) return undefined
    let activo = true
    setCargando(true); setError('')
    getReport({ tipo: periodo, mes, semana }).then((r) => activo && setReporte(r)).catch((e) => activo && setError(e.message)).finally(() => activo && setCargando(false))
    return () => { activo = false }
  }, [full, periodo, mes, semana])

  const filas = useMemo(() => (reporte ? filasDelReporte(reporte, productos) : []), [reporte, productos])
  const masVendidos = reporte?.masVendidos || []
  const movimientos = reporte?.resumenMovimientos || []
  const mermas = reporte?.mermas || []
  const cierres = reporte?.cierres || { cantidad: 0, totalDiferencia: 0, totalFaltantes: 0, totalSobrantes: 0, conDiferencia: 0, lista: [] }

  const nombreVista = !full ? 'Reportes de Inventario' : vista === 'ventas' ? 'Ventas y Rentabilidad' : vista === 'inventario' ? 'Inventario, Agotados y Stock Bajo' : 'Movimientos, Mermas y Cierres'
  const periodoTexto = !full ? 'Inventario actual' : periodo === 'semanal' ? `Semanal (${etiquetaSemana(semana)})` : `Mensual (${etiquetaMes(mes)})`

  return (
    <section className="print-reporte space-y-8">
      <header className="solo-imprimir mb-4 border-b-2 border-gray-900 pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-700">LA QUESERÍA</p>
            <h1 className="text-lg font-bold text-gray-900">{full ? `Reportes Integrales — ${nombreVista}` : 'Reportes de Inventario'}</h1>
          </div>
          <div className="text-right text-[9pt] leading-snug text-gray-800">
            <p><strong>Período:</strong> {periodoTexto}</p>
            <p><strong>Generado:</strong> {new Date().toLocaleString('es-CR')}</p>
            <p><strong>Emitido por:</strong> {usuario?.nombre || 'Sistema'}</p>
          </div>
        </div>
      </header>
      <div className="no-imprimir flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-title text-2xl font-bold text-titulo">{full ? 'Reportes Integrales' : 'Reportes de Inventario'}</h1>
          <p className="mt-1 text-xs text-apagado">
            {full
              ? (periodo === 'semanal'
                ? `Resumen semanal (${etiquetaSemana(semana)}), comparado con la semana anterior.`
                : `Resumen de ${etiquetaMes(mes)}, comparado con el mes anterior.`)
              : 'Datos reales de la base de datos.'}
          </p>
        </div>
        {full && (
          <div className="no-imprimir flex flex-wrap items-end gap-2">
            <div>
              <label className="etiqueta" htmlFor="reporte-periodo">Período</label>
              <select id="reporte-periodo" className="campo !w-auto" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
                <option value="mensual">Mensual</option>
                <option value="semanal">Semanal</option>
              </select>
            </div>
            {periodo === 'mensual' ? (
              <div>
                <label className="etiqueta" htmlFor="reporte-mes">Mes</label>
                <select id="reporte-mes" className="campo !w-auto" value={mes} onChange={(e) => setMes(e.target.value)}>{MESES.map((m) => <option key={m} value={m}>{etiquetaMes(m)}</option>)}</select>
              </div>
            ) : (
              <div>
                <label className="etiqueta" htmlFor="reporte-semana">Semana</label>
                <select id="reporte-semana" className="campo !w-auto" value={semana} onChange={(e) => setSemana(e.target.value)}>{SEMANAS.map((s) => <option key={s} value={s}>{etiquetaSemana(s)}</option>)}</select>
              </div>
            )}
            <button type="button" className="boton-suave" disabled={!reporte} onClick={() => descargarCsv(`reporte-${periodo === 'semanal' ? semana : mes}.csv`, COLUMNAS_CSV, filas)}><Icon name="descargar" size={14} />CSV</button>
            <button type="button" className="boton-suave" onClick={() => window.print()}><Icon name="imprimir" size={14} />Imprimir / PDF</button>
          </div>
        )}
      </div>

      {full && (
        <div className="no-imprimir flex flex-wrap gap-2">
          <button type="button" className={`chip ${vista === 'ventas' ? 'activo' : ''}`} onClick={() => setVista('ventas')}>Ventas y Rentabilidad</button>
          <button type="button" className={`chip ${vista === 'inventario' ? 'activo' : ''}`} onClick={() => setVista('inventario')}>Inventario, Agotados y Stock Bajo</button>
          <button type="button" className={`chip ${vista === 'movimientos' ? 'activo' : ''}`} onClick={() => setVista('movimientos')}>Movimientos, Mermas y Cierres</button>
        </div>
      )}

      {full ? (
        <DataState loading={cargando || cargandoProductos} error={error || errorProductos} onRetry={error ? () => setMes((m) => m) : cargar} label="Calculando el reporte del mes…">
          {reporte && vista === 'ventas' && (
            <div className="space-y-8">
              <KpiCards reporte={reporte} />
              <Seccion titulo="Productos más vendidos (por cantidad)" nota="Ranking por volumen vendido durante el mes seleccionado.">
                <div className="tabla-caja"><div className="overflow-x-auto"><table className="tabla">
                  <thead><tr><th>#</th><th>Producto</th><th className="text-right">Cantidad vendida</th><th className="text-right">Ventas (₡)</th></tr></thead>
                  <tbody>
                    {masVendidos.length === 0 && <tr><td colSpan={4} className="!py-6 text-center text-tenue">Sin ventas registradas en este mes.</td></tr>}
                    {masVendidos.map((f, idx) => (
                      <tr key={f.producto}>
                        <td className="font-bold text-oro-claro">{idx + 1}</td>
                        <td><b className="text-titulo">{f.nombre}</b></td>
                        <td className="text-right font-bold">{cantidad(f.vendidas)} {unidadCorta(f.unidad)}</td>
                        <td className="text-right text-oro-claro">{crc(f.ingresos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div></div>
              </Seccion>
              <Seccion titulo="Ventas por producto" nota="Lo vendido, el costo y la ganancia real de cada producto en el mes.">
                <SalesByProduct rows={filas} />
              </Seccion>
              <Seccion titulo="Unidades ingresadas vs vendidas" nota="Cuántas unidades entraron al inventario y cuántas se vendieron: así se distinguen los productos de alta y baja rotación.">
                <UnitsComparison rows={filas} />
              </Seccion>
              <Seccion titulo="Productos más y menos rentables" nota="Ordenados con la ganancia real del mes. Los que no se vendieron aparecen al final.">
                <ProfitRanking rows={filas} />
              </Seccion>
              <DailyDetail days={reporte.porDia} />
            </div>
          )}

          {reporte && vista === 'inventario' && (
            <InventoryReport products={productos} />
          )}

          {reporte && vista === 'movimientos' && (
            <div className="space-y-8">
              <Seccion titulo="Resumen de movimientos de inventario del mes" nota="Entradas, compras, salidas, mermas, devoluciones, conciliaciones y ventas.">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {movimientos.length === 0 && <p className="col-span-full font-mono text-xs text-tenue">Sin movimientos en este mes.</p>}
                  {movimientos.map((m) => (
                    <div key={m.tipo} className="metrica">
                      <span className="metrica-etiqueta">{m.tipo}</span>
                      <div className="metrica-valor text-oro-claro">{m.movimientos}</div>
                      <p className="mt-1 font-mono text-[10px] text-apagado">Neto: {m.cantidadTotal > 0 ? '+' : ''}{cantidad(m.cantidadTotal)}</p>
                    </div>
                  ))}
                </div>
              </Seccion>

              <Seccion titulo="Mermas registradas en el mes">
                <div className="tabla-caja"><div className="overflow-x-auto"><table className="tabla">
                  <thead><tr><th>Fecha</th><th>Producto</th><th className="text-right">Cantidad</th><th>Usuario</th><th>Motivo</th></tr></thead>
                  <tbody>
                    {mermas.length === 0 && <tr><td colSpan={5} className="!py-6 text-center text-tenue">No se registraron mermas en este mes.</td></tr>}
                    {mermas.map((m) => (
                      <tr key={m._id}>
                        <td className="text-apagado">{fechaCorta(m.createdAt)}</td>
                        <td className="font-semibold text-titulo">{m.nombreProducto}</td>
                        <td className="text-right font-bold text-peligro">{cantidad(m.cantidad)} {unidadCorta(m.unidad)}</td>
                        <td className="text-apagado">{m.usuarioNombre || 'Sistema'}</td>
                        <td className="text-[11px] text-apagado">{m.nota || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div></div>
              </Seccion>

              <Seccion titulo="Cierres de caja y diferencias de efectivo">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="metrica"><span className="metrica-etiqueta">Cierres del mes</span><div className="metrica-valor">{cierres.cantidad}</div></div>
                  <div className="metrica"><span className="metrica-etiqueta">Con diferencia</span><div className="metrica-valor text-oro-claro">{cierres.conDiferencia}</div></div>
                  <div className="metrica"><span className="metrica-etiqueta">Faltantes acumulados</span><div className="metrica-valor text-peligro">{crc(cierres.totalFaltantes)}</div></div>
                  <div className="metrica"><span className="metrica-etiqueta">Sobrantes acumulados</span><div className="metrica-valor text-exito">{crc(cierres.totalSobrantes)}</div></div>
                </div>
                <div className="tabla-caja"><div className="overflow-x-auto"><table className="tabla">
                  <thead><tr><th>#</th><th>Fecha</th><th>Empleado</th><th className="text-right">Ventas</th><th className="text-right">Esperado</th><th className="text-right">Contado</th><th className="text-right">Diferencia</th><th>Estado</th></tr></thead>
                  <tbody>
                    {cierres.lista.length === 0 && <tr><td colSpan={8} className="!py-6 text-center text-tenue">No hay cierres de caja cerrados en este mes.</td></tr>}
                    {cierres.lista.map((c) => (
                      <tr key={c._id}>
                        <td className="font-bold text-oro-claro">#{c.numero}</td>
                        <td className="text-apagado">{fechaCorta(c.fechaCierre)}</td>
                        <td className="font-semibold text-titulo">{c.usuarioNombre}</td>
                        <td className="text-right">{crc(c.ventasTotal)}</td>
                        <td className="text-right">{crc(c.efectivoEsperado)}</td>
                        <td className="text-right font-bold">{crc(c.efectivoContado)}</td>
                        <td className={`text-right font-bold ${c.diferencia === 0 ? 'text-exito' : c.diferencia > 0 ? 'text-oro-claro' : 'text-peligro'}`}>{c.diferencia > 0 ? '+' : ''}{crc(c.diferencia)}</td>
                        <td><span className="estado estado-neutro uppercase">{c.estado}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table></div></div>
              </Seccion>
            </div>
          )}
        </DataState>
      ) : (
        <>
          <div className="nota">
            <strong>Reportes de ventas no disponibles.</strong> Las ventas por producto, las unidades ingresadas frente a vendidas y la rentabilidad real
            necesitan que el backend guarde ventas y movimientos de stock. Mientras tanto, estos son los reportes de inventario con datos reales.
          </div>
          <DataState loading={cargandoProductos} error={errorProductos} onRetry={cargar} label="Cargando productos…">
            <InventoryReport products={productos} />
          </DataState>
        </>
      )}
    </section>
  )
}
