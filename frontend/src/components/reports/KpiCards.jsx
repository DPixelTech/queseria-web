import { crc } from '../../utils/format'
import { variacion } from '../../utils/reports'
import Delta from './Delta'

// Las 4 cifras del mes, cada una comparada con el mes anterior.
// Si existen registros históricos con IVA, se informa como nota histórica sin alterar los importes.
export default function KpiCards({ reporte }) {
  const { totales: t, anterior: a, tipo } = reporte
  const margen = t.ingresos > 0 ? Math.round((t.ganancia / t.ingresos) * 100) : 0
  const sufijo = tipo === 'semanal' ? 'de la semana' : 'del mes'
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="metrica"><span className="metrica-etiqueta">Ventas {sufijo}</span><div className="metrica-valor text-oro-claro">{crc(t.ingresos)}</div><Delta valor={variacion(t.ingresos, a.ingresos)} /></div>
      <div className="metrica"><span className="metrica-etiqueta">Ganancia {sufijo}</span><div className="metrica-valor text-exito">{crc(t.ganancia)}</div><p className="mt-1 font-mono text-[10px] text-apagado">Margen real: {margen} %</p><Delta valor={variacion(t.ganancia, a.ganancia)} /></div>
      <div className="metrica"><span className="metrica-etiqueta">Transacciones</span><div className="metrica-valor">{t.transacciones}</div><Delta valor={variacion(t.transacciones, a.transacciones)} /></div>
      <div className="metrica">
        <span className="metrica-etiqueta">Ticket promedio</span>
        <div className="metrica-valor">{crc(t.ticketPromedio)}</div>
        {t.ivaCobrado > 0 && <p className="mt-1 font-mono text-[10px] text-apagado">IVA histórico registrado: {crc(t.ivaCobrado)}</p>}
      </div>
    </div>
  )
}
