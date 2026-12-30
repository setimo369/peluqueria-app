import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { brand } from '../brand.config'
import { useBusiness } from '../context/BusinessContext'
import { getAppointmentByToken } from '../lib/api'
import { getMyTokens } from '../lib/storage'
import { capitalize, formatDate, formatTime } from '../lib/time'
import type { AppointmentView } from '../lib/types'
import StatusBadge from './StatusBadge'

interface Item {
  token: string
  appt: AppointmentView
}

export default function MyAppointments() {
  const { business, settings } = useBusiness()
  const [items, setItems] = useState<Item[]>([])
  const tz = settings?.timezone ?? 'America/La_Paz'

  useEffect(() => {
    const tokens = getMyTokens()
    if (tokens.length === 0) return
    let cancelled = false
    Promise.all(
      tokens.map((token) =>
        getAppointmentByToken(token)
          .then((appt) => (appt ? { token, appt } : null))
          .catch(() => null),
      ),
    ).then((rows) => {
      if (cancelled) return
      const upcoming = rows
        .filter((r): r is Item => r !== null)
        .filter(
          (r) =>
            (r.appt.status === 'pending' || r.appt.status === 'confirmed') &&
            Date.parse(r.appt.ends_at) > Date.now(),
        )
        .sort((a, b) => Date.parse(a.appt.starts_at) - Date.parse(b.appt.starts_at))
      setItems(upcoming)
    })
    return () => {
      cancelled = true
    }
  }, [business])

  if (items.length === 0) return null

  return (
    <section className="mb-10">
      <h2 className="mb-3 text-xl font-bold">Mis próximas citas</h2>
      <ul className="space-y-3">
        {items.map(({ token, appt }) => (
          <li key={token}>
            <Link
              to={`/cita/${token}`}
              className="flex items-center justify-between gap-3 rounded-brand border border-primary/40 bg-surface p-4"
            >
              <div>
                <p className="font-semibold">{appt.service_name}</p>
                <p className="text-sm text-muted">
                  {capitalize(formatDate(appt.starts_at, tz, brand.locale))} ·{' '}
                  {formatTime(appt.starts_at, tz, brand.locale)}
                </p>
              </div>
              <StatusBadge status={appt.status} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
