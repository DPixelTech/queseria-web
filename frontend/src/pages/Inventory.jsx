import { useState } from 'react'
import DataState from '../components/DataState'
import Icon from '../components/Icon'
import InventorySummary from '../components/inventory/InventorySummary'
import InventoryTable from '../components/inventory/InventoryTable'
import MovementsModal from '../components/inventory/MovementsModal'
import StockActionModal from '../components/inventory/StockActionModal'
import DeleteProductModal from '../components/products/DeleteProductModal'
import ProductModal from '../components/products/ProductModal'
import { useAuth } from '../hooks/useAuth'
import { useProducts } from '../hooks/useProducts'
import { norm } from '../utils/format'
import { estadoStock } from '../utils/inventory'
import { categoriasPresentes } from '../utils/products'

// Panel de inventario con búsqueda, filtros, movimientos trazables, conciliación e historial.
export default function Inventory() {
  const { usuario, esAdmin } = useAuth()
  const { productos, cargando, error, cargar } = useProducts()
  const puedeHistorialGlobal = esAdmin || usuario?.rol === 'jefe'
  const [editar, setEditar] = useState(null)
  const [borrar, setBorrar] = useState(null)
  const [accionStock, setAccionStock] = useState(null)
  const [historial, setHistorial] = useState({ abierto: false, producto: null })
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState('Todas')
  const [estadoFiltro, setEstadoFiltro] = useState('todos')

  const q = norm(busqueda.trim())
  const filtrados = productos.filter((p) => {
    if (categoria !== 'Todas' && p.categoria !== categoria) return false
    if (estadoFiltro === 'agotado' && p.stock > 0) return false
    if (['crit', 'bajo', 'normal'].includes(estadoFiltro) && estadoStock(p) !== estadoFiltro) return false
    if (q && !norm(`${p.nombre} ${p.codigo} ${p.proveedor} ${p.categoria}`).includes(q)) return false
    return true
  })

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-title text-2xl font-bold text-titulo">Panel de Inventario</h1>
        {puedeHistorialGlobal && (
          <button type="button" className="boton-suave" onClick={() => setHistorial({ abierto: true, producto: null })}>
            <Icon name="reportes" size={14} />Historial de Movimientos
          </button>
        )}
      </div>

      <DataState loading={cargando} error={error} onRetry={cargar} label="Cargando inventario…">
        <InventorySummary products={productos} />
        <p className="nota">
          <strong>Estado del stock:</strong> depende del <strong>stock mínimo</strong> de cada producto. Crítico si el stock es igual o menor al mínimo;
          bajo hasta el doble del mínimo; normal por encima. Las alertas suman bajo y crítico.
        </p>

        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            className="campo flex-1 min-w-52"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, código SKU o proveedor…"
            aria-label="Buscar en inventario"
          />
          <select className="campo !w-auto" value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Filtrar categoría">
            <option value="Todas">Todas las categorías</option>
            {categoriasPresentes(productos).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="campo !w-auto" value={estadoFiltro} onChange={(e) => setEstadoFiltro(e.target.value)} aria-label="Filtrar estado">
            <option value="todos">Todos los estados</option>
            <option value="agotado">Agotados (0)</option>
            <option value="crit">Crítico</option>
            <option value="bajo">Bajo</option>
            <option value="normal">Normal</option>
          </select>
        </div>

        <InventoryTable
          products={filtrados}
          onEdit={setEditar}
          onDelete={setBorrar}
          onStockAction={(p, initialType) => setAccionStock({ product: p, initialType })}
          onHistory={(p) => setHistorial({ abierto: true, producto: p })}
        />
      </DataState>

      {editar && <ProductModal product={editar} onClose={() => setEditar(null)} />}
      {borrar && <DeleteProductModal product={borrar} onClose={() => setBorrar(null)} />}
      {accionStock && <StockActionModal product={accionStock.product} initialType={accionStock.initialType} onClose={() => setAccionStock(null)} />}
      {historial.abierto && <MovementsModal product={historial.producto} onClose={() => setHistorial({ abierto: false, producto: null })} />}
    </section>
  )
}
