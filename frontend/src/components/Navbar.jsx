import { useCallback, useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useCapabilities } from '../hooks/useCapabilities'
import { useServerStatus } from '../hooks/useServerStatus'
import { useTheme } from '../hooks/useTheme'
import { useTicket } from '../hooks/useTicket'
import { useToast } from '../hooks/useToast'
import { API_URL } from '../services/api'
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../services/notificationService'
import { ROLES } from '../utils/constants'
import { fechaCorta } from '../utils/format'
import Avatar from './Avatar'
import Icon from './Icon'
import Logo from './Logo'
import Modal from './Modal'

const MENU = [
  { ruta: '/catalogo', modulo: 'catalogo', texto: 'CATÁLOGO & BUSCADOR', icono: 'catalogo' },
  { ruta: '/inventario', modulo: 'inventario', texto: 'INVENTARIO Y STOCK', icono: 'inventario' },
  { ruta: '/compras', modulo: 'compras', texto: 'COMPRAS Y VOUCHERS', icono: 'descargar', soloConExtension: true },
  { ruta: '/ventas', modulo: 'ventas', texto: 'PUNTO DE VENTA (CAJA)', icono: 'ventas' },
  { ruta: '/caja', modulo: 'caja', texto: 'CIERRE DE CAJA', icono: 'candado', soloConExtension: true },
  { ruta: '/solicitudes', modulo: 'solicitudes', texto: 'SOLICITUDES', icono: 'alerta', soloConExtension: true },
  { ruta: '/reportes', modulo: 'reportes', texto: 'REPORTES MENSUALES', icono: 'reportes' },
  { ruta: '/usuarios', modulo: 'usuarios', texto: 'USUARIOS Y ROLES', icono: 'users', soloConExtension: true },
]
const TEXTO = { comprobando: 'Comprobando servidor…', conectado: 'Servidor conectado', 'sin-conexion': 'Sin conexión con el servidor' }
const PUNTO = { comprobando: 'bg-tenue', conectado: 'bg-exito', 'sin-conexion': 'bg-peligro' }
const servidor = (() => { try { return new URL(API_URL).host } catch { return API_URL } })()

// Menú lateral de tu diseño: marca, usuario (o estado del servidor), módulos según el rol y modo claro/oscuro.
// En celular se contrae y se abre con el botón de las tres rayas.
export default function Navbar() {
  const [abierto, setAbierto] = useState(false)
  const [panelNotif, setPanelNotif] = useState(false)
  const [notificaciones, setNotificaciones] = useState([])
  const [noLeidas, setNoLeidas] = useState(0)
  const estado = useServerStatus()
  const { full } = useCapabilities()
  const { usuario, puede, salir } = useAuth()
  const { tema, alternar } = useTheme()
  const { ticket } = useTicket()
  const { toast } = useToast()
  const items = MENU.filter((m) => (full || !m.soloConExtension) && puede(m.modulo))

  const cargarNotificaciones = useCallback(async () => {
    if (!full || !usuario) return
    try {
      const res = await getNotifications()
      setNotificaciones(res.notificaciones || [])
      setNoLeidas(res.noLeidas || 0)
    } catch { /* silencio en polling */ }
  }, [full, usuario])

  useEffect(() => {
    cargarNotificaciones()
    if (!full || !usuario) return undefined
    const id = setInterval(cargarNotificaciones, 30000)
    return () => clearInterval(id)
  }, [cargarNotificaciones, full, usuario])

  const leerUna = async (id) => {
    try {
      await markNotificationRead(id)
      setNotificaciones((prev) => prev.map((n) => (n._id === id ? { ...n, leida: true } : n)))
      setNoLeidas((c) => Math.max(0, c - 1))
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const leerTodas = async () => {
    try {
      await markAllNotificationsRead()
      setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })))
      setNoLeidas(0)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <aside className="no-imprimir flex w-full shrink-0 flex-col justify-between border-b border-linea bg-lateral md:sticky md:top-0 md:h-screen md:w-64 md:overflow-y-auto md:border-b-0 md:border-r">
      <div>
        <div className="flex items-center gap-3 border-b border-linea p-5">
          <Logo size={44} className="!mx-0 shrink-0" />
          <div>
            <h2 className="font-title text-lg leading-none text-oro-pastel">LA QUESERÍA</h2>
            <span className="font-mono text-[10px] uppercase tracking-widest text-apagado">Quesería &amp; Panadería</span>
          </div>
          <button type="button" className="boton-suave ml-auto md:hidden" onClick={() => setAbierto(!abierto)} aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={abierto}>
            <Icon name={abierto ? 'cerrar' : 'menu'} size={18} />
          </button>
        </div>

        <div className={`${abierto ? 'block' : 'hidden'} md:block`}>
          {full && usuario ? (
            <NavLink to="/perfil" onClick={() => setAbierto(false)} aria-label="Abrir mi perfil" className="flex items-center gap-3 border-b border-linea bg-panel px-5 py-4 hover:bg-fila">
              <Avatar user={usuario} size={40} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-titulo">{usuario.nombre}</span>
                <span className="block truncate text-[11px] text-apagado">{usuario.email}</span>
                <span className="mt-1 inline-block rounded bg-oro/15 px-1.5 py-0.5 font-mono text-[10px] text-oro-claro">{ROLES[usuario.rol]}</span>
              </span>
            </NavLink>
          ) : (
            <div className="border-b border-linea bg-panel px-5 py-4">
              <p className="text-xs font-medium text-titulo"><span className={`mr-2 inline-block h-2 w-2 rounded-full ${PUNTO[estado]}`} />{TEXTO[estado]}</p>
              <span className="font-mono text-[10px] text-apagado">{servidor}</span>
            </div>
          )}
          <nav className="grid gap-1 p-3" aria-label="Módulos">
            {items.map((m) => (
              <NavLink key={m.ruta} to={m.ruta} onClick={() => setAbierto(false)}
                className={({ isActive }) => `flex w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-left font-mono text-xs font-semibold tracking-wider transition ${isActive ? 'border-oro/30 bg-oro/10 text-oro-claro' : 'border-transparent text-apagado hover:bg-fila hover:text-titulo'}`}>
                <Icon name={m.icono} />
                {m.texto}
                {m.ruta === '/ventas' && ticket.length > 0 && <span className="ml-auto rounded-full bg-oro px-2 py-0.5 text-[10px] font-bold text-sobre-oro">{ticket.length}</span>}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>

      <div className={`${abierto ? 'block' : 'hidden'} space-y-1 border-t border-linea p-4 md:block`}>
        {full && usuario && (
          <button type="button" onClick={() => { setPanelNotif(true); cargarNotificaciones() }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 font-mono text-xs text-apagado transition hover:bg-oro/10 hover:text-oro-claro">
            <Icon name="alerta" />
            NOTIFICACIONES
            {noLeidas > 0 && <span className="ml-auto rounded-full bg-oro px-2 py-0.5 text-[10px] font-bold text-sobre-oro">{noLeidas}</span>}
          </button>
        )}
        <button type="button" onClick={alternar} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 font-mono text-xs text-apagado transition hover:bg-oro/10 hover:text-oro-claro">
          <Icon name={tema === 'claro' ? 'luna' : 'sol'} />{tema === 'claro' ? 'MODO OSCURO' : 'MODO CLARO'}
        </button>
        {full && usuario && (
          <button type="button" onClick={salir} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 font-mono text-xs text-apagado transition hover:bg-peligro/10 hover:text-peligro">
            <Icon name="salir" />CERRAR SESIÓN
          </button>
        )}
      </div>

      {panelNotif && (
        <Modal title="Centro de Notificaciones" onClose={() => setPanelNotif(false)} wide>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-apagado">{noLeidas} sin leer</span>
              {noLeidas > 0 && (
                <button type="button" className="boton-accion" onClick={leerTodas}>Marcar todas como leídas</button>
              )}
            </div>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {notificaciones.length === 0 && (
                <p className="py-8 text-center font-mono text-xs text-tenue">No tienes notificaciones por ahora.</p>
              )}
              {notificaciones.map((n) => (
                <div key={n._id} className={`rounded-xl border p-3 ${n.leida ? 'border-linea bg-campo/40 opacity-80' : 'border-oro/40 bg-oro/10'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-titulo">{n.titulo}</p>
                      <p className="mt-1 text-xs text-apagado">{n.mensaje}</p>
                      <p className="mt-1 font-mono text-[10px] text-tenue">{fechaCorta(n.createdAt)}</p>
                    </div>
                    {!n.leida && (
                      <button type="button" className="boton-accion shrink-0" onClick={() => leerUna(n._id)}>Leída</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 border-t border-linea pt-3">
              <NavLink to="/caja" className="boton-suave" onClick={() => { setPanelNotif(false); setAbierto(false) }}>Ir a Cierres de Caja</NavLink>
              <NavLink to="/solicitudes" className="boton-oro" onClick={() => { setPanelNotif(false); setAbierto(false) }}>Ir a Solicitudes</NavLink>
              <button type="button" className="boton-suave" onClick={() => setPanelNotif(false)}>Cerrar</button>
            </div>
          </div>
        </Modal>
      )}
    </aside>
  )
}
