import { useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useProducts } from '../../hooks/useProducts'
import { useToast } from '../../hooks/useToast'
import { UNIDADES_ENTERAS } from '../../utils/constants'
import { cantidad, unidadCorta } from '../../utils/format'
import Field from '../Field'
import Modal from '../Modal'

const TIPOS = [
  { id: 'entrada', etiqueta: 'Entrada (+) — Ingreso de mercancía' },
  { id: 'merma', etiqueta: 'Merma (-) — Producto vencido o dañado' },
  { id: 'devolucion', etiqueta: 'Devolución (+) — Reingreso de cliente' },
  { id: 'salida', etiqueta: 'Salida (-) — Consumo interno o retiro' },
  { id: 'ajuste', etiqueta: 'Ajuste (+/-) — Corrección manual' },
  { id: 'conciliacion', etiqueta: 'Conciliación física — Conteo real vs digital' },
]

export default function StockActionModal({ product, initialType = 'entrada', onClose }) {
  const { usuario } = useAuth()
  const { ajustar, conciliar } = useProducts()
  const { toast } = useToast()
  const esEmpleado = usuario?.rol === 'empleado'
  const tiposDisponibles = esEmpleado ? TIPOS.filter((t) => t.id !== 'conciliacion') : TIPOS
  const [tipo, setTipo] = useState(esEmpleado && initialType === 'conciliacion' ? 'entrada' : initialType)
  const [valor, setValor] = useState(initialType === 'conciliacion' ? String(product.stock) : '')
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const esEntera = UNIDADES_ENTERAS.includes(product.unidad)
  const step = esEntera ? '1' : '0.001'
  const esConciliacion = tipo === 'conciliacion'
  const diferencia = esConciliacion && valor !== '' ? Number(valor) - product.stock : 0

  const enviar = async (e) => {
    e.preventDefault()
    setError('')
    const num = Number(valor)
    if (!Number.isFinite(num)) return setError('Ingresa una cantidad numérica válida.')

    setEnviando(true)
    if (esConciliacion) {
      const r = await conciliar(product, num, nota.trim())
      setEnviando(false)
      if (r.error) return setError(r.error)
      toast(r.diferencia === 0 ? 'Inventario físico coincide con el digital' : `Conciliación aplicada (${r.diferencia > 0 ? '+' : ''}${cantidad(r.diferencia)} ${unidadCorta(product.unidad)})`)
      return onClose()
    }

    if (num === 0) {
      setEnviando(false)
      return setError('La cantidad debe ser distinta de cero.')
    }
    const delta = (tipo === 'merma' || tipo === 'salida') ? -Math.abs(num) : (tipo === 'entrada' || tipo === 'devolucion') ? Math.abs(num) : num
    const r = await ajustar(product, delta, nota.trim(), tipo)
    setEnviando(false)
    if (r.error) return setError(r.error)
    toast(`Movimiento (${tipo}) registrado para ${product.nombre}`)
    onClose()
  }

  return (
    <Modal title={`Movimiento de Stock: ${product.nombre}`} onClose={onClose}>
      <form onSubmit={enviar} className="space-y-4">
        <div className="rounded-xl border border-linea2 bg-campo/50 p-3 font-mono text-xs">
          <span className="text-apagado">Stock digital actual: </span>
          <strong className="text-oro-claro">{cantidad(product.stock)} {unidadCorta(product.unidad)}</strong>
        </div>

        <Field id="m-tipo" label="Tipo de operación">
          <select id="m-tipo" className="campo" value={tipo} onChange={(e) => { setTipo(e.target.value); setError('') }}>
            {tiposDisponibles.map((t) => <option key={t.id} value={t.id}>{t.etiqueta}</option>)}
          </select>
        </Field>

        {esConciliacion ? (
          <>
            <Field
              id="m-conteo"
              label={`Conteo físico real (${unidadCorta(product.unidad)})`}
              type="number"
              min="0"
              step={step}
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              required
            />
            <div className="rounded-lg border border-linea2 bg-campo px-3 py-2 font-mono text-xs">
              Diferencia a registrar:{' '}
              <strong className={diferencia === 0 ? 'text-exito' : diferencia > 0 ? 'text-oro-claro' : 'text-peligro'}>
                {diferencia > 0 ? '+' : ''}{cantidad(diferencia)} {unidadCorta(product.unidad)}
              </strong>
            </div>
          </>
        ) : (
          <Field
            id="m-cantidad"
            label={`Cantidad (${unidadCorta(product.unidad)})${tipo === 'ajuste' ? ' — usa negativo para restar' : ''}`}
            type="number"
            min={tipo === 'ajuste' ? undefined : (esEntera ? '1' : '0.001')}
            step={step}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            required
            placeholder={esEntera ? 'Ej: 5' : 'Ej: 0.250'}
          />
        )}

        <Field id="m-nota" label="Motivo / Observación (trazabilidad)" hint={!esEmpleado && tipo === 'entrada' ? 'Opcional para entradas' : 'Obligatorio (mínimo 3 caracteres)'}>
          <textarea
            id="m-nota"
            rows={2}
            className="campo"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={200}
            required={esEmpleado || tipo !== 'entrada'}
            placeholder="Ej: Queso vencido en cámara fría / Ingreso de proveedor…"
          />
        </Field>

        <p role="alert" className="error-texto">{error}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="boton-suave" onClick={onClose}>Cancelar</button>
          <button type="submit" className="boton-oro" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Confirmar Movimiento'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
