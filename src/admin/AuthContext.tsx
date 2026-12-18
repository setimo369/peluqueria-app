import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { Outlet } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type AuthState = 'loading' | 'out' | 'notadmin' | 'admin'

interface AuthValue {
  state: AuthState
  email: string | null
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>('loading')
  const [email, setEmail] = useState<string | null>(null)

  const evaluate = useCallback(async (session: Session | null) => {
    if (!session) {
      setEmail(null)
      setState('out')
      return
    }
    setEmail(session.user.email ?? null)
    const { data, error } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle()
    setState(!error && data ? 'admin' : 'notadmin')
  }, [])

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => evaluate(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      // Se difiere para no hacer consultas dentro del propio callback de autenticación
      setTimeout(() => void evaluate(session), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [evaluate])

  const value = useMemo<AuthValue>(
    () => ({
      state,
      email,
      signIn: async (mail, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password })
        return error ? 'Correo o contraseña incorrectos.' : null
      },
      signOut: async () => {
        await supabase.auth.signOut()
      },
    }),
    [state, email],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Ruta raíz de /admin: da acceso a la sesión a todas las pantallas del panel */
export function AdminRoot() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AdminRoot')
  return ctx
}
