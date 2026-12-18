import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { brand } from '../brand.config'
import { useBusiness } from '../context/BusinessContext'
import { supabase } from '../lib/supabase'
import { capitalize, formatDate, formatTime, ymdInTz } from '../lib/time'
import type { AdminAppointment } from '../lib/types'
import { countPending, getAppointment, ownInserts } from './adminApi'
import { AdminVersionContext } from './AdminVersion'
import { useAuth } from './AuthContext'
import { playBeep } from './sound'

interface Toast {
  id: string
  text: string
  ymd: string
}

const NAV = [
  { to: '/admin', label: 'Citas', end: true },
  { to: '/admin/servicios', label: 'Servicios', end: false },
  { to: '/admin/equipo', label: 'Equipo', end: false },
  { to: '/admin/horarios', label: 'Horarios', end: false },
  { to: '/admin/clientes', label: 'Clientes', end: false },
  { to: '/admin/ajustes', label: 'Ajustes', end: false },
]

export default function AdminLayout() {
  const { email, signOut } = useAuth()
  const { settings } = useBusiness()
  const navigate = useNavigate()
  const [version, setVersion] = useState(0)
  const [pending, setPending] = useState(0)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  )

  const tzRef = useRef(settings?.timezone ?? 'America/La_Paz')
  tzRef.current = settings?.timezone ?? 'America/La_Paz'

  const shareText = encodeURIComponent(
    `Â¡Hola! Te comparto la app de ${brand.name} para que reserves tu corte fÃ¡cil sin esperar ðŸ’ˆ\nEntra aquÃ­ y toca "Instalar app": https://barberianemo.vercel.app`,
  )

  const notifyNew = useCallback((a: AdminAppointment) => {
    const tz = tzRef.current
    const text = `${a.clients?.full_name ?? 'Cliente'} Â· ${a.services?.name ?? 'Servicio'} Â· ${capitalize(
      formatDate(a.starts_at, tz, brand.locale),
    )} ${formatTime(a.starts_at, tz, brand.locale)}`
    setToasts((t) => [{ id: a.id, text, ymd: ymdInTz(a.starts_at, tz) }, ...t].slice(0, 4))
    playBeep()
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('Nueva reserva', { body: text, icon: '/icons/icon-192.png' })
      } catch {
        // algunos navegadores mÃ³viles no permiten Notification() directo
      }
    }
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== a.id)), 10000)
  }, [])

  // Tiempo real: cualquier cambio en las citas refresca las pantallas; las nuevas reservas avisan
  useEffect(() => {
    const channel = supabase
      .channel('admin-appointments')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, (payload) => {
        setVersion((v) => v + 1)
        if (payload.eventType !== 'INSERT') return
        const id = (payload.new as { id?: string }).id
        if (!id || ownInserts.has(id)) return
        void getAppointment(id)
          .then(notifyNew)
          .catch(() => undefined)
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [notifyNew])

  useEffect(() => {
    void countPending()
      .then(setPending)
      .catch(() => undefined)
  }, [version])

  async function enableNotifications() {
    if (typeof Notification === 'undefined') return
    setPerm(await Notification.requestPermission())
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/admin" className="font-display text-lg font-bold text-primary">
            {brand.name} · Admin
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <a
              href={'https://wa.me'/?text=, + shareText}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-primary bg-primary/10 px-3 py-1 font-semibold text-primary hover:bg-primary hover:text-primary-ink"
            >
              Enviar app por WhatsApp
            </a>

            {perm === 'default' && (
              <button type="button" onClick={() => void enableNotifications()} className="text-primary underline">
                Activar avisos
              </button>
            )}
            <span className="hidden text-muted sm:inline">{email}</span>
            <button type="button" onClick={() => void signOut()} className="text-muted underline">
              Salir
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 pb-3">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-semibold ${
                  isActive
                    ? 'border-primary bg-primary text-primary-ink'
                    : 'border-line bg-surface text-ink'
                }`
              }
            >
              {item.label}
              {item.to === '/admin' && pending > 0 && (
                <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">{pending}</span>
              )}
            </NavLink>
          ))}
        </nav>
      </header>

      {toasts.length > 0 && (
        <div className="fixed inset-x-3 top-3 z-50 mx-auto max-w-md space-y-2">
          {toasts.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setToasts((all) => all.filter((x) => x.id !== t.id))
                navigate(`/admin?fecha=${t.ymd}`)
              }}
              className="block w-full rounded-brand border border-primary bg-surface p-3 text-left shadow-lg"
            >
              <span className="block text-xs font-semibold uppercase text-primary">Nueva reserva</span>
              <span className="block text-sm">{t.text}</span>
            </button>
          ))}
        </div>
      )}

      <main className="mx-auto max-w-5xl px-4 py-6">
        <AdminVersionContext.Provider value={version}>
          <Outlet />
        </AdminVersionContext.Provider>
      </main>
    </div>
  )
}

