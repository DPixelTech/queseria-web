import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import LogoutFarewell from '../components/LogoutFarewell'
import { useCapabilities } from '../hooks/useCapabilities'
import { useToast } from '../hooks/useToast'
import * as auth from '../services/authService'
import { setToken, getToken } from '../services/session'
import * as users from '../services/userService'
import { PERMISOS } from '../utils/constants'
import { AuthContext } from './contexts'

// Sesión de usuario. Solo existe cuando el backend tiene la extensión; si no, el sistema se abre sin sesión.
// El token lo entrega el servidor; los permisos de verdad los valida el servidor en cada petición.
export default function AuthProvider({ children }) {
  const { cargando: cargandoCaps, full, error: errorCaps, marcarConUsuarios } = useCapabilities()
  const { toast } = useToast()
  const [usuario, setUsuario] = useState(null)
  const [verificando, setVerificando] = useState(true)
  const [despidiendo, setDespidiendo] = useState('')
  const timerRef = useRef(null)

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])

  // Al abrir la app: si hay token guardado, comprobarlo con el servidor
  useEffect(() => {
    if (cargandoCaps) return
    if (!full || !getToken()) { setVerificando(false); return }
    auth.getMe().then(setUsuario).catch(() => setToken('')).finally(() => setVerificando(false))
  }, [cargandoCaps, full])

  const salir = useCallback(({ animar = true } = {}) => {
    setToken('') // Cierre real inmediato de la sesión
    if (timerRef.current) clearTimeout(timerRef.current)
    const primerNombre = usuario?.nombre?.split(' ')[0] || ''
    if (!animar || !primerNombre) {
      setDespidiendo('')
      setUsuario(null)
      return
    }
    setDespidiendo(primerNombre)
    timerRef.current = setTimeout(() => {
      setUsuario(null)
      setDespidiendo('')
      timerRef.current = null
    }, 2000)
  }, [usuario])

  useEffect(() => {
    const vencida = () => { salir({ animar: false }); toast('Tu sesión terminó. Inicia sesión de nuevo.', 'error') }
    window.addEventListener('q:sesion-vencida', vencida)
    return () => window.removeEventListener('q:sesion-vencida', vencida)
  }, [salir, toast])

  const entrar = useCallback(async (resultado) => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
    setDespidiendo('')
    setToken(resultado.token); setUsuario(resultado.usuario); marcarConUsuarios()
    toast(`Sesión iniciada: ${resultado.usuario.nombre.split(' ')[0]}`)
  }, [toast, marcarConUsuarios])

  const iniciarSesion = useCallback(async (datos) => entrar(await auth.login(datos)), [entrar])
  const registrar = useCallback(async (datos) => entrar(await auth.register(datos)), [entrar])

  // Perfil (PATCH /api/usuarios/yo) y contraseña
  const actualizarPerfil = useCallback(async (datos) => { setUsuario(await users.updateMyProfile(datos)) }, [])
  const cambiarPassword = useCallback((datos) => users.changeMyPassword(datos), [])
  const eliminarCuenta = useCallback(async (password) => { await users.deleteMyAccount(password); salir({ animar: false }) }, [salir])

  const puede = useCallback((modulo) => !errorCaps && (!full || (!!usuario && PERMISOS[usuario.rol]?.includes(modulo))), [errorCaps, full, usuario])
  const esAdmin = !errorCaps && (!full || usuario?.rol === 'admin') // crear, editar y eliminar productos (sin la extensión no hay roles)

  const valor = useMemo(
    () => ({ usuario, verificando, iniciarSesion, registrar, salir, actualizarPerfil, cambiarPassword, eliminarCuenta, puede, esAdmin }),
    [usuario, verificando, iniciarSesion, registrar, salir, actualizarPerfil, cambiarPassword, eliminarCuenta, puede, esAdmin],
  )
  return (
    <AuthContext.Provider value={valor}>
      {children}
      <LogoutFarewell nombre={despidiendo} />
    </AuthContext.Provider>
  )
}
