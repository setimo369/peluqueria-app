import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { brand } from '../brand.config'
import InstallButton from '../components/InstallButton'
import { useBusiness } from '../context/BusinessContext'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { btnGhost, btnPrimary, Field, inputCls, Notice } from './ui'

export default function AdminLogin() {
  const { state, signIn, signOut } = useAuth()
  const { basePath, settings } = useBusiness()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const businessName = settings?.business_name || brand.name

  useEffect(() => {
    document.title = `${businessName} · Admin`
  }, [businessName])

  if (state === 'admin') return <Navigate to={`${basePath}/admin`} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    const err = await signIn(email.trim(), password)
    if (err) setError(err)
    setBusy(false)
  }

  async function handleReset() {
    const clean = email.trim()
    if (!clean) {
      setError('Escribe tu correo arriba y luego toca "¿Olvidaste tu contraseña?".')
      return
    }
    setBusy(true)
    setError(null)
    setInfo(null)
    const { error: rErr } = await supabase.auth.resetPasswordForEmail(clean, {
      redirectTo: `${window.location.origin}${basePath}/admin/ajustes`,
    })
    if (rErr) setError(rErr.message)
    else setInfo('Te enviamos un enlace a tu correo para crear una contraseña nueva.')
    setBusy(false)
  }

  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="mb-1 text-center text-3xl font-bold text-primary">{businessName}</h1>
      <p className="mb-8 text-center text-muted">Acceso administrador</p>

      {state === 'notadmin' ? (
        <div>
          <Notice kind="error">Tu usuario no tiene permisos de administrador en este negocio.</Notice>
          <button type="button" onClick={() => void signOut()} className={`${btnGhost} w-full`}>
            Salir
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Notice kind="error">{error}</Notice>}
          {info && <Notice kind="ok">{info}</Notice>}
          <Field label="Correo">
            <input
              className={inputCls}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
          </Field>
          <Field label="Contraseña">
            <input
              className={inputCls}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Field>
          <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleReset()}
            className="w-full text-center text-xs text-muted underline hover:text-primary"
          >
            ¿Olvidaste tu contraseña?
          </button>
        </form>
      )}

      <div className="mt-8 border-t border-line pt-6 text-center">
        <p className="mb-3 text-sm text-muted">
          Instala el panel en tu celular o computador para entrar con un toque.
        </p>
        <InstallButton label="Instalar panel" appName={`${businessName} Admin`} className="w-full" />
      </div>
    </main>
  )
}
