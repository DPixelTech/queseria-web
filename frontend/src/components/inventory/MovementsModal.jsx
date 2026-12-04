import { useCallback, useEffect, useState } from 'react'
import { getMovementsHistory, getProductMovements } from '../../services/stockService'
import { cantidad, unidadCorta } from '../../utils/format'
import DataState from '../DataState'
import Modal from '../Modal'

const TIPOS_FILTRO = ['', 'entrada', 'compra', 'venta', 'merma', 'devolucion', 'salida', 'ajuste', 'conciliacion']

export default function MovementsModal({ product = null, onClose }) {
  const [movimientos, setMovimientos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [tipo, setTipo] = useState('')
  const [buscar, setBuscar] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const data = product
        ? await getProductMovements(product._id, { limite: 100 })
        : await getMovementsHistory({ ...(tipo ? { tipo } : {}), ...(buscar.trim() ? { buscar: buscar.trim() } : {}), limite: 120 })
      setMovimientos(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }, [product, tipo, buscar])

  useEffect(() => { cargar() }, [cargar])

  return (
    <Modal title={product ? `Historial de Stock: ${product.nombre}` : 'Historial Global de Movimientos'} onClose={onClose} wide>
      <div className="space-y-4">
        {!product && (
          <div className="flex flex-wrap gap-2">
            <select className="campo !w-auto" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Filtrar por tipo">
              {TIPOS_FILTRO.map((t) => <option key={t || 'todos'} value={t}>{t ? t.toUpperCase() : 'Todos los tipos'}</option>)}
            </select>
            <input type="search" className="campo flex-1" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por producto, usuario o motivo…" aria-label="Buscar en movimientos" />
          </div>
        )}

        <DataState loading={cargando} error={error} onRetry={cargar} label="Cargando movimientos…">
          <div className="tabla-caja max-h-[420px] overflow-y-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  {!product && <th>Producto</th>}
                  <th>Tipo</th>
                  <th>Usuario</th>
                  <th className="text-right">Ant.</th>
                  <th className="text-right">Modif.</th>
                  <th className="text-right">Final</th>
                  <th>Motivo</th>
                </tr>
              </thead>
              <tbody>
                {movimientos.length === 0 && (
                  <tr><td colSpan={product ? 7 : 8} className="!py-8 text-center text-tenue">No hay movimientos registrados.</td></tr>
                )}
                {movimientos.map((m) => (
                  <tr key={m._id}>
                    <td className="whitespace-nowrap text-apagado">
                      {new Date(m.createdAt).toLocaleString('es-CR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    {!product && <td className="font-semibold text-titulo">{m.nombreProducto}</td>}
                    <td><span className="estado estado-neutro uppercase">{m.tipo}</span></td>
                    <td className="text-apagado">{m.usuarioNombre || 'Sistema'}</td>
                    <td className="text-right text-apagado">{cantidad(m.stockAnterior)}</td>
                    <td className={`text-right font-bold ${m.cantidad >= 0 ? 'text-exito' : 'text-peligro'}`}>
                      {m.cantidad > 0 ? '+' : ''}{cantidad(m.cantidad)} {unidadCorta(m.unidad)}
                    </td>
                    <td className="text-right font-bold text-titulo">{cantidad(m.stockNuevo)}</td>
                    <td className="max-w-48 text-[11px] text-apagado">{m.nota || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataState>

        <div className="flex justify-end">
          <button type="button" className="boton-suave" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </Modal>
  )
}
