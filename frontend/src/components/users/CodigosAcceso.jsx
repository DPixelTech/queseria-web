import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { getAccessCodes } from '../../services/userService'

// Códigos que se piden en "Crear cuenta". Solo los entrega el backend al administrador (GET /api/usuarios/codigos-acceso);
// no están escritos en el código del frontend. Si alguno no está configurado en el .env del servidor, sale vacío.
export default function CodigosAcceso() {
  const { usuario } = useAuth()
  const [codigos, setCodigos] = useState(null)
  const [error, setError] = useState('')
  const [mostrar, setMostrar] = useState(false)

  useEffect(() => {
    if (usuario?.rol !== 'admin') return undefined
    let activo = true
    getAccessCodes().then((c) => activo && setCodigos(c)).catch((err) => activo && setError(err.message))
    return () => { activo = false }
  }, [usuario?.rol])

  if (usuario?.rol !== 'admin') return null
  if (error) return <p role="alert" className="error-texto text-center">No se pudieron cargar los códigos: {error}</p>
  if (!codigos) return null

  const items = [
    { etiqueta: 'Admin:', valor: codigos.CODIGO_ADMIN ?? '' },
    { etiqueta: 'jefe:', valor: codigos.CODIGO_JEFE ?? '' },
    { etiqueta: 'Empleado:', valor: codigos.CODIGO_EMPLEADO ?? '' },
  ]

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-3">
      <button type="button" className="boton-suave max-w-full whitespace-normal break-words text-xs" onClick={() => setMostrar((v) => !v)}>
        {mostrar ? 'Ocultar códigos de registro' : 'Mostrar códigos de registro'}
      </button>
      {mostrar && (
        <div data-testid="codigos-acceso" className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
          {items.map((item) => (
            <div key={item.etiqueta} className="min-w-0 rounded-lg border border-linea bg-campo px-4 py-2.5 text-center font-mono text-xs text-oro-claro">
              <span className="font-semibold text-titulo">{item.etiqueta}</span>{' '}
              <span className="select-all break-all [overflow-wrap:anywhere]">{item.valor}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}