import { Route, Routes } from 'react-router-dom'
import AdminAppointments from './admin/AdminAppointments'
import AdminClients from './admin/AdminClients'
import AdminGuard from './admin/AdminGuard'
import AdminHours from './admin/AdminHours'
import AdminLogin from './admin/AdminLogin'
import AdminServices from './admin/AdminServices'
import AdminSettings from './admin/AdminSettings'
import AdminStaff from './admin/AdminStaff'
import { AdminRoot } from './admin/AuthContext'
import SuperAdmin from './admin/SuperAdmin'
import { BusinessProvider } from './context/BusinessContext'
import { isSupabaseConfigured } from './lib/supabase'
import AppointmentPage from './pages/Appointment'
import Book from './pages/Book'
import Home from './pages/Home'
import Placeholder from './pages/Placeholder'
import SetiiShowcase from './pages/SetiiShowcase'

function MissingConfig() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-primary">Falta configurar Supabase</h1>
      <p className="mt-3 text-muted">
        Copia <code>.env.example</code> a <code>.env</code> y completa{' '}
        <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>. Si ya está
        desplegada, agrega esas variables en Vercel y vuelve a desplegar.
      </p>
    </main>
  )
}

export default function App() {
  if (!isSupabaseConfigured) return <MissingConfig />

  return (
    <BusinessProvider>
      <Routes>
        {/* Vitrina Pública SETII en raíz (/) */}
        <Route path="/" element={<SetiiShowcase />} />
        <Route path="/reservar" element={<Book />} />
        <Route path="/cita/:token" element={<AppointmentPage />} />

        {/* Panel Maestro SETII */}
        <Route path="/superadmin" element={<AdminRoot />}>
          <Route index element={<SuperAdmin />} />
        </Route>

        {/* Admin del negocio por defecto (/admin) */}
        <Route path="/admin" element={<AdminRoot />}>
          <Route path="login" element={<AdminLogin />} />
          <Route element={<AdminGuard />}>
            <Route index element={<AdminAppointments />} />
            <Route path="servicios" element={<AdminServices />} />
            <Route path="equipo" element={<AdminStaff />} />
            <Route path="horarios" element={<AdminHours />} />
            <Route path="clientes" element={<AdminClients />} />
            <Route path="ajustes" element={<AdminSettings />} />
          </Route>
        </Route>

        {/* Rutas dinámicas por cliente (/:slug, /:slug/reservar, /:slug/admin) */}
        <Route path="/:slug" element={<Home />} />
        <Route path="/:slug/reservar" element={<Book />} />
        <Route path="/:slug/admin" element={<AdminRoot />}>
          <Route path="login" element={<AdminLogin />} />
          <Route element={<AdminGuard />}>
            <Route index element={<AdminAppointments />} />
            <Route path="servicios" element={<AdminServices />} />
            <Route path="equipo" element={<AdminStaff />} />
            <Route path="horarios" element={<AdminHours />} />
            <Route path="clientes" element={<AdminClients />} />
            <Route path="ajustes" element={<AdminSettings />} />
          </Route>
        </Route>

        <Route path="*" element={<Placeholder title="Página no encontrada" step="ninguna parte" />} />
      </Routes>
    </BusinessProvider>
  )
}

