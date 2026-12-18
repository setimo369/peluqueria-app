import { Navigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { useAuth } from './AuthContext'

export default function AdminGuard() {
  const { state } = useAuth()
  if (state === 'loading') {
    return <p className="p-10 text-center text-muted">Cargando…</p>
  }
  if (state === 'out' || state === 'notadmin') {
    return <Navigate to="/admin/login" replace />
  }
  return <AdminLayout />
}
