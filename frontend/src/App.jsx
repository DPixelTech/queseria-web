import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { RequireAuth, RequireModule } from './components/RequireAuth'
import CashClose from './pages/CashClose'
import Catalog from './pages/Catalog'
import Inventory from './pages/Inventory'
import Login from './pages/Login'
import Pos from './pages/Pos'
import ProductRequests from './pages/ProductRequests'
import Profile from './pages/Profile'
import Purchases from './pages/Purchases'
import Reports from './pages/Reports'
import Users from './pages/Users'

// Solo las rutas de la aplicación. Cada pantalla vive en pages/ y sus piezas en components/.
//  - RequireAuth: con la extensión del backend exige sesión iniciada (si no, manda al login).
//  - RequireModule: además revise que el rol tenga permiso para ese módulo.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/catalogo" replace />} />
          <Route path="/catalogo" element={<Catalog />} />
          <Route path="/inventario" element={<RequireModule modulo="inventario"><Inventory /></RequireModule>} />
          <Route path="/compras" element={<RequireModule modulo="compras"><Purchases /></RequireModule>} />
          <Route path="/ventas" element={<RequireModule modulo="ventas"><Pos /></RequireModule>} />
          <Route path="/caja" element={<RequireModule modulo="caja"><CashClose /></RequireModule>} />
          <Route path="/solicitudes" element={<RequireModule modulo="solicitudes"><ProductRequests /></RequireModule>} />
          <Route path="/reportes" element={<RequireModule modulo="reportes"><Reports /></RequireModule>} />
          <Route path="/usuarios" element={<RequireModule modulo="usuarios"><Users /></RequireModule>} />
          <Route path="/perfil" element={<RequireModule modulo="perfil"><Profile /></RequireModule>} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/catalogo" replace />} />
    </Routes>
  )
}
