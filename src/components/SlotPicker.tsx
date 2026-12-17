import { useEffect, useMemo, useState } from 'react'
import { brand } from '../brand.config'
import { useBusiness } from '../context/BusinessContext'
import { friendlyError, getAvailableSlots } from '../lib/api'
import {
  addDays,
  capitalize,
  diffDays,
  formatTime,
  formatYmd,
  todayInTz,
  weekdayOf,
} from '../lib/time'
import type { Slot } from '../lib/types'

export interface PickedSlot {
  iso: string
  staffId: string
}

interface Props {
  serviceId: string
  staffId: string | null
  excludeAppointmentId?: string | null
  selectedIso?: string | null
  refreshKey?: number
  onSelect: (slot: PickedSlot) => void
}

export default function SlotPicker({
  serviceId,
  staffId,
  excludeAppointmentId = null,
  selectedIso = null,
  refreshKey = 0,
  onSelect,
}: Props) {
  const { settings, hours, staffServices } = useBusiness()
  const tz = settings?.timezone ?? 'America/La_Paz'
  const maxDays = settings?.max_advance_days ?? 60
  const today = todayInTz(tz)
  const lastDay = addDays(today, maxDays)

  // Días de la semana en que algún profesional elegible atiende
  const openWeekdays = useMemo(() => {
    const ids = new Set(
      staffId
        ? [staffId]
        : staffServices.filter((s) => s.service_id === serviceId).map((s) => s.staff_id),
    )
    return new Set(hours.filter((h) => ids.has(h.staff_id)).map((h) => h.weekday))
  }, [hours, staffServices, serviceId, staffId])

  const isEnabled = (ymd: string) =>
    ymd >= today && ymd <= lastDay && openWeekdays.has(weekdayOf(ymd))

  const firstDay = useMemo(() => {
    for (let i = 0; i <= maxDays; i++) {
      const ymd = addDays(today, i)
      if (openWeekdays.has(weekdayOf(ymd))) return ymd
    }
    return null
  }, [today, maxDays, openWeekdays])

  const [date, setDate] = useState<string | null>(null)
  const [weekOffset, setWeekOffset] = useState(0)
  const [slots, setSlots] = useState<Slot[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDate((current) => {
      const next = current && isEnabled(current) ? current : firstDay
      if (next) setWeekOffset(Math.floor(diffDays(today, next) / 7))
      return next
    })
  }, [firstDay])

  useEffect(() => {
    if (!date) return
    let cancelled = false
    setLoading(true)
    setError(null)
    getAvailableSlots({ serviceId, date, staffId, excludeAppointmentId })
      .then((rows) => {
        if (!cancelled) setSlots(rows)
      })
      .catch((e) => {
        if (!cancelled) {
          setSlots([])
          setError(friendlyError(e))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [serviceId, date, staffId, excludeAppointmentId, refreshKey])

  // Una sola hora aunque varios profesionales estén libres
  const times = useMemo(() => {
    const map = new Map<string, PickedSlot>()
    for (const s of slots) {
      const iso = new Date(s.slot_start).toISOString()
      if (!map.has(iso)) map.set(iso, { iso, staffId: s.staff_id })
    }
    return [...map.values()].sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso))
  }, [slots])

  if (!firstDay) {
    return <p className="text-muted">Por ahora no hay horarios disponibles para este servicio.</p>
  }

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, weekOffset * 7 + i))
  const monthLabel = capitalize(
    formatYmd(days[0], brand.locale, { month: 'long', year: 'numeric' }),
  )

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="font-semibold">{monthLabel}</p>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Semana anterior"
            disabled={weekOffset <= 0}
            onClick={() => setWeekOffset((w) => w - 1)}
            className="rounded-brand border border-line px-3 py-1 disabled:opacity-30"
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Semana siguiente"
            disabled={(weekOffset + 1) * 7 > maxDays}
            onClick={() => setWeekOffset((w) => w + 1)}
            className="rounded-brand border border-line px-3 py-1 disabled:opacity-30"
          >
            →
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((ymd) => {
          const enabled = isEnabled(ymd)
          const active = ymd === date
          return (
            <button
              key={ymd}
              type="button"
              disabled={!enabled}
              onClick={() => setDate(ymd)}
              className={`flex flex-col items-center rounded-brand border px-1 py-2 text-sm ${
                active
                  ? 'border-primary bg-primary text-primary-ink'
                  : 'border-line bg-surface'
              } ${enabled ? '' : 'opacity-30'}`}
            >
              <span className="text-xs uppercase">
                {formatYmd(ymd, brand.locale, { weekday: 'short' }).replace('.', '')}
              </span>
              <span className="text-lg font-semibold">{ymd.slice(8)}</span>
            </button>
          )
        })}
      </div>

      {date && (
        <p className="mb-3 mt-6 font-semibold">
          {capitalize(
            formatYmd(date, brand.locale, { weekday: 'long', day: 'numeric', month: 'long' }),
          )}
        </p>
      )}

      {loading && <p className="text-muted">Buscando horarios…</p>}
      {error && <p className="text-red-500">{error}</p>}
      {!loading && !error && times.length === 0 && (
        <p className="text-muted">No quedan horarios este día. Prueba con otra fecha.</p>
      )}

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {times.map((t) => (
          <button
            key={t.iso}
            type="button"
            onClick={() => onSelect(t)}
            className={`rounded-brand border px-2 py-2 font-semibold ${
              t.iso === selectedIso
                ? 'border-primary bg-primary text-primary-ink'
                : 'border-line bg-surface hover:border-primary'
            }`}
          >
            {formatTime(t.iso, tz, brand.locale)}
          </button>
        ))}
      </div>
    </div>
  )
}
