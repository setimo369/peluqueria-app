import { Route, Routes } from 'react-router-dom'
import { BusinessProvider } from './context/BusinessContext'
import { isSupabaseConfigured } from './lib/supabase'
import AppointmentPage from './pages/Appointment'
import Book from './pages/Book'
import Home from './pages/Home'
import Placeholder from './pages/Placeholder'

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
        <Route path="/" element={<Home />} />
        <Route path="/reservar" element={<Book />} />
        <Route path="/cita/:token" element={<AppointmentPage />} />
        <Route path="/admin/login" element={<Placeholder title="Acceso administrador" step="el paso 4" />} />
        <Route path="/admin/*" element={<Placeholder title="Panel administrativo" step="el paso 4" />} />
        <Route path="*" element={<Placeholder title="Página no encontrada" step="ninguna parte" />} />
      </Routes>
    </BusinessProvider>
  )
}
