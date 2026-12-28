import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useBusiness } from '../context/BusinessContext'
import { supabase } from '../lib/supabase'
import AdminLayout from './AdminLayout'
import { useAuth } from './AuthContext'

export default function AdminGuard() {
  const { state } = useAuth()
  const { business, basePath } = useBusiness()
  const [ownerPath, setOwnerPath] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    if (state !== 'admin' || !business) {
      setChecking(false)
      return
    }
    setChecking(true)
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        setChecking(false)
        return
      }
      const { data: row } = await supabase
        .from('admin_users')
        .select('business_id, is_super_admin, businesses(slug)')
        .eq('user_id', data.user.id)
        .maybeSingle()

      if (row?.is_super_admin || row?.business_id === business.id) {
        setOwnerPath(null)
      } else {
        const raw = row?.businesses as unknown
        const biz = Array.isArray(raw) ? (raw[0] as { slug?: string } | undefined) : (raw as { slug?: string } | null)
        setOwnerPath(biz?.slug ? `/${biz.slug}/admin` : '/')
      }
      setChecking(false)
    })
  }, [state, business])

  if (state === 'loading' || checking) {
    return <p className="p-10 text-center text-muted">Cargando…</p>
  }
  if (state === 'out' || state === 'notadmin') {
    return <Navigate to={`${basePath}/admin/login`} replace />
  }
  if (ownerPath) {
    return <Navigate to={ownerPath} replace />
  }
  return <AdminLayout />
}
