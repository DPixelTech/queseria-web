import { useAuth } from '../../hooks/useAuth'
import { cantidad, crc, unidadCorta } from '../../utils/format'
import { ETIQUETA_ESTADO, estadoStock } from '../../utils/inventory'
import Icon from '../Icon'

// Tabla del inventario con acciones trazables (movimiento/conciliación, historial, edición y eliminación).
export default function InventoryTable({ products, onEdit, onDelete, onStockAction, onHistory }) {
  const { usuario, esAdmin } = useAuth()
  const puedeConciliar = esAdmin || usuario?.rol === 'jefe'

  return (
    <div className="tabla-caja">
      <div className="overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr><th>SKU</th><th>Producto</th><th>Categoría</th><th>Precio (₡)</th><th>Stock Actual</th><th>Estado</th><th className="text-right">Acciones</th></tr>
          </thead>
          <tbody>
            {products.length === 0 && <tr><td colSpan={7} className="!py-8 text-center text-tenue">No hay productos que coincidan con el filtro.</td></tr>}
            {products.map((p) => {
              const estado = estadoStock(p)
              return (
                <tr key={p._id}>
                  <td className="text-oro-claro">{p.codigo || '—'}</td>
                  <td className="min-w-52">
                    <b className="text-titulo">{p.nombre}{p.presentacion ? ` (${p.presentacion})` : ''}</b>
                    <span className="mt-0.5 block text-[10px] font-normal text-tenue">{p.proveedor || 'Sin proveedor'} · mínimo {cantidad(p.stockMinimo)}</span>
                  </td>
                  <td className="text-apagado">{p.categoria}</td>
                  <td className="font-bold text-oro-claro">{crc(p.precioVenta)}</td>
                  <td>
                    <span className="font-bold">{cantidad(p.stock)} <span className="font-normal text-apagado">{unidadCorta(p.unidad)}</span></span>
                  </td>
                  <td>
                    <span className={`estado estado-${estado}`}>
                      {p.stock <= 0 ? 'AGOTADO' : ETIQUETA_ESTADO[estado]}
                    </span>
                  </td>
                  <td>
                    <div className="flex flex-wrap justify-end gap-1">
                      <button type="button" className="boton-accion" onClick={() => onStockAction(p, 'entrada')}>Movimiento</button>
                      {puedeConciliar && <button type="button" className="boton-accion" onClick={() => onStockAction(p, 'conciliacion')}>Conciliar</button>}
                      <button type="button" className="boton-accion" onClick={() => onHistory(p)}>Historial</button>
                      {esAdmin && <button type="button" className="boton-accion" onClick={() => onEdit(p)} aria-label={`Editar ${p.nombre}`}><Icon name="editar" size={12} />Editar</button>}
                      {esAdmin && <button type="button" className="boton-accion peligro" onClick={() => onDelete(p)} aria-label={`Eliminar ${p.nombre}`}><Icon name="papelera" size={12} /></button>}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
