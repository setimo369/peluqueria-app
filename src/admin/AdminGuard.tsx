import { Navigate } from 'react-router-dom'
import { useBusiness } from '../context/BusinessContext'
import AdminLayout from './AdminLayout'
import { useAuth } from './AuthContext'

export default function AdminGuard() {
  const { state } = useAuth()
  const { basePath } = useBusiness()
  if (state === 'loading') {
    return <p className="p-10 text-center text-muted">Cargando…</p>
  }
  if (state === 'out' || state === 'notadmin') {
    return <Navigate to={`${basePath}/admin/login`} replace />
  }
  return <AdminLayout />
}
