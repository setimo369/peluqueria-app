import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { brand } from '../brand.config'
import StatusBadge from '../components/StatusBadge'
import { useBusiness } from '../context/BusinessContext'
import { normalizePhone } from '../lib/phone'
import {
  addDays,
  capitalize,
  dayRangeIso,
  formatDate,
  formatMoney,
  formatTime,
  formatYmd,
  hhmmInTz,
  todayInTz,
  whatsappLink,
  ymdInTz,
  zonedToIso,
} from '../lib/time'
import type { AdminAppointment, AppointmentStatus, Staff } from '../lib/types'
import {
  adminError,
  createAppointment,
  listAppointmentsBetween,
  listPendingAppointments,
  listUpcomingActive,
  markReminderSent,
  moveAppointment,
  setAppointmentStatus,
} from './adminApi'
import { useAdminVersion } from './AdminVersion'
import { btnDanger, btnGhost, btnPrimary, Field, inputCls, Modal, Notice } from './ui'

type View = 'day' | 'pending' | 'reminders'
type Filter = 'all' | AppointmentStatus

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'pending', label: 'Pendientes' },
  { key: 'confirmed', label: 'Confirmadas' },
  { key: 'completed', label: 'Completadas' },
  { key: 'cancelled', label: 'Canceladas' },
]

function useEligibleStaff(serviceId: string): Staff[] {
  const { staff, staffServices } = useBusiness()
  return useMemo(() => {
    const ids = new Set(staffServices.filter((s) => s.service_id === serviceId).map((s) => s.staff_id))
    return staff.filter((s) => ids.has(s.id))
  }, [staff, staffServices, serviceId])
}

function CreateModal({
  defaultDate,
  onClose,
  onCreated,
}: {
  defaultDate: string
  onClose: () => void
  onCreated: () => void
}) {
  const { settings, services } = useBusiness()
  const tz = settings?.timezone ?? 'America/La_Paz'
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '')
  const eligible = useEligibleStaff(serviceId)
  const [staffId, setStaffId] = useState('')
  const [date, setDate] = useState(defaultDate)
  const [time, setTime] = useState('10:00')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState<AppointmentStatus>('confirmed')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const effectiveStaff = eligible.some((s) => s.id === staffId) ? staffId : (eligible[0]?.id ?? '')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const normalized = normalizePhone(phone, brand.countryCode)
    if (!serviceId || !effectiveStaff) return setError('Elige un servicio y un profesional.')
    if (fullName.trim().length < 2) return setError('Escribe el nombre del cliente.')
    if (normalized.length < 7) return setError('Escribe un teléfono válido.')
    setBusy(true)
    setError(null)
    try {
      await createAppointment({
        serviceId,
        staffId: effectiveStaff,
        startsAt: zonedToIso(date, time, tz),
        fullName: fullName.trim(),
        phone: normalized,
        notes: notes.trim() || undefined,
        status,
      })
      onCreated()
    } catch (err) {
      setError(adminError(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="Nueva cita" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Notice kind="error">{error}</Notice>}
        <Field label="Servicio">
          <select className={inputCls} value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.duration_min} min)
              </option>
            ))}
          </select>
        </Field>
        {eligible.length > 1 && (
          <Field label="Profesional">
            <select className={inputCls} value={effectiveStaff} onChange={(e) => setStaffId(e.target.value)}>
              {eligible.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha">
            <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Hora">
            <input type="time" step={300} className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} required />
          </Field>
        </div>
        <Field label="Nombre del cliente">
          <input className={inputCls} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </Field>
        <Field label="Teléfono" hint={`Sin código de país se usa +${brand.countryCode}.`}>
          <input className={inputCls} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </Field>
        <Field label="Notas (opcional)">
          <textarea className={inputCls} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <Field label="Estado">
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as AppointmentStatus)}>
            <option value="confirmed">Confirmada</option>
            <option value="pending">Pendiente</option>
          </select>
        </Field>
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
          {busy ? 'Guardando…' : 'Crear cita'}
        </button>
      </form>
    </Modal>
  )
}

function MoveModal({
  appt,
  onClose,
  onMoved,
}: {
  appt: AdminAppointment
  onClose: () => void
  onMoved: () => void
}) {
  const { settings } = useBusiness()
  const tz = settings?.timezone ?? 'America/La_Paz'
  const eligible = useEligibleStaff(appt.service_id)
  const [date, setDate] = useState(ymdInTz(appt.starts_at, tz))
  const [time, setTime] = useState(hhmmInTz(appt.starts_at, tz))
  const [staffId, setStaffId] = useState(appt.staff_id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const duration = Date.parse(appt.ends_at) - Date.parse(appt.starts_at)
      const startsAt = zonedToIso(date, time, tz)
      await moveAppointment(appt.id, {
        startsAt,
        endsAt: new Date(Date.parse(startsAt) + duration).toISOString(),
        staffId,
      })
      onMoved()
    } catch (err) {
      setError(adminError(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="Mover cita" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Notice kind="error">{error}</Notice>}
        <p className="text-sm text-muted">
          {appt.clients?.full_name} · {appt.services?.name}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha">
            <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Hora">
            <input type="time" step={300} className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} required />
          </Field>
        </div>
        {eligible.length > 1 && (
          <Field label="Profesional">
            <select className={inputCls} value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              {eligible.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <p className="text-xs text-muted">
          Como administrador puedes mover la cita aunque el horario esté fuera de la agenda; solo se
          bloquea si choca con otra cita del mismo profesional.
        </p>
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
          {busy ? 'Guardando…' : 'Guardar cambio'}
        </button>
      </form>
    </Modal>
  )
}

function AppointmentCard({
  a,
  tz,
  symbol,
  multi,
  showDate,
  onStatus,
  onMove,
  onReminded,
}: {
  a: AdminAppointment
  tz: string
  symbol: string
  multi: boolean
  showDate: boolean
  onStatus: (id: string, status: AppointmentStatus, confirmText?: string) => void
  onMove: (a: AdminAppointment) => void
  onReminded: (id: string) => void
}) {
  const time = `${formatTime(a.starts_at, tz, brand.locale)} – ${formatTime(a.ends_at, tz, brand.locale)}`
  const dateLabel = capitalize(formatDate(a.starts_at, tz, brand.locale))
  const phone = a.clients?.phone ?? ''
  const dim = a.status === 'cancelled' || a.status === 'no_show'
  const canRemind = (a.status === 'pending' || a.status === 'confirmed') && Date.parse(a.ends_at) > Date.now()
  const reminderText = `Hola ${a.clients?.full_name ?? ''}, te recordamos tu cita de ${a.services?.name ?? ''} el ${dateLabel} a las ${formatTime(a.starts_at, tz, brand.locale)} en ${brand.name}. Si no puedes asistir, cancela o cambia tu cita aquí: ${window.location.origin}/cita/${a.manage_token}`

  return (
    <li className={`rounded-brand border border-line bg-surface p-4 ${dim ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold text-primary">
            {showDate && <span className="mr-2 text-ink">{dateLabel}</span>}
            {time}
          </p>
          <p className="font-semibold">{a.services?.name}</p>
        </div>
        <StatusBadge status={a.status} />
      </div>

      <div className="mt-2 text-sm">
        <p className="font-semibold">{a.clients?.full_name}</p>
        <p className="text-muted">
          <a href={`tel:+${phone}`} className="underline">
            +{phone}
          </a>
          {multi && a.staff?.name ? ` · Con ${a.staff.name}` : ''}
          {' · '}
          {formatMoney(a.price, symbol, brand.locale)}
        </p>
        {a.notes && <p className="mt-1 text-muted">Nota: {a.notes}</p>}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {a.status === 'pending' && (
          <button type="button" className={btnPrimary} onClick={() => onStatus(a.id, 'confirmed')}>
            Confirmar
          </button>
        )}
        {a.status === 'confirmed' && (
          <>
            <button type="button" className={btnPrimary} onClick={() => onStatus(a.id, 'completed')}>
              Completada
            </button>
            <button type="button" className={btnGhost} onClick={() => onStatus(a.id, 'no_show')}>
              No asistió
            </button>
          </>
        )}
        {(a.status === 'pending' || a.status === 'confirmed') && (
          <>
            <button type="button" className={btnGhost} onClick={() => onMove(a)}>
              Mover
            </button>
            <button
              type="button"
              className={btnDanger}
              onClick={() => onStatus(a.id, 'cancelled', '¿Cancelar esta cita?')}
            >
              Cancelar
            </button>
          </>
        )}
        {(a.status === 'cancelled' || a.status === 'no_show' || a.status === 'completed') && (
          <button type="button" className={btnGhost} onClick={() => onStatus(a.id, 'confirmed')}>
            Volver a confirmada
          </button>
        )}
        {phone && (
          <a
            href={whatsappLink(
              phone,
              canRemind
                ? reminderText
                : `Hola ${a.clients?.full_name ?? ''}, te escribimos de ${brand.name} sobre tu cita de ${a.services?.name ?? ''} el ${dateLabel} a las ${formatTime(a.starts_at, tz, brand.locale)}.`,
            )}
            target="_blank"
            rel="noreferrer"
            onClick={canRemind ? () => onReminded(a.id) : undefined}
            className={`rounded-brand border px-4 py-2 font-semibold ${
              canRemind && !a.reminder_sent_at ? 'border-primary text-primary' : 'border-line'
            }`}
          >
            {!canRemind ? 'WhatsApp' : a.reminder_sent_at ? 'Recordado ✓ · reenviar' : 'Recordar por WhatsApp'}
          </a>
        )}
      </div>
    </li>
  )
}

export default function AdminAppointments() {
  const { settings } = useBusiness()
  const version = useAdminVersion()
  const [params, setParams] = useSearchParams()
  const tz = settings?.timezone ?? 'America/La_Paz'
  const symbol = settings?.currency_symbol ?? 'Bs'
  const multi = settings?.multi_staff ?? false
  const today = todayInTz(tz)
  const date = params.get('fecha') ?? today

  const [view, setView] = useState<View>('day')
  const [filter, setFilter] = useState<Filter>('all')
  const [items, setItems] = useState<AdminAppointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [moving, setMoving] = useState<AdminAppointment | null>(null)
  const [refresh, setRefresh] = useState(0)

  const setDate = (d: string) => {
    setView('day')
    setParams(d === today ? {} : { fecha: d })
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const request =
      view === 'pending'
        ? listPendingAppointments()
        : view === 'reminders'
          ? listUpcomingActive(48)
          : (() => {
            const [from, to] = dayRangeIso(date, tz)
            return listAppointmentsBetween(from, to)
          })()
    request
      .then((rows) => {
        if (!cancelled) {
          setItems(rows)
          setError(null)
        }
      })
      .catch((e) => {
        if (!cancelled) setError(adminError(e))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [view, date, tz, version, refresh])

  async function changeStatus(id: string, status: AppointmentStatus, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return
    try {
      await setAppointmentStatus(id, status)
      setRefresh((r) => r + 1)
    } catch (e) {
      setError(adminError(e))
    }
  }

  async function onReminded(id: string) {
    try {
      await markReminderSent(id)
      setRefresh((r) => r + 1)
    } catch (e) {
      setError(adminError(e))
    }
  }

  const visible = items.filter((i) => filter === 'all' || i.status === filter)
  const active = items.filter((i) => i.status !== 'cancelled' && i.status !== 'no_show')
  const income = active.reduce((sum, i) => sum + Number(i.price), 0)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          {view === 'pending'
            ? 'Pendientes de confirmar'
            : view === 'reminders'
              ? 'Recordatorios (próximas 48 h)'
              : capitalize(formatYmd(date, brand.locale, { weekday: 'long', day: 'numeric', month: 'long' }))}
        </h1>
        <button type="button" className={btnPrimary} onClick={() => setCreating(true)}>
          + Nueva cita
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" className={btnGhost} onClick={() => setDate(addDays(date, -1))} aria-label="Día anterior">
          ←
        </button>
        <button type="button" className={btnGhost} onClick={() => setDate(today)}>
          Hoy
        </button>
        <button type="button" className={btnGhost} onClick={() => setDate(addDays(date, 1))} aria-label="Día siguiente">
          →
        </button>
        <input
          type="date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className={`${inputCls} w-auto`}
          aria-label="Elegir fecha"
        />
        <button
          type="button"
          className={view === 'pending' ? btnPrimary : btnGhost}
          onClick={() => setView(view === 'pending' ? 'day' : 'pending')}
        >
          Pendientes
        </button>
        <button
          type="button"
          className={view === 'reminders' ? btnPrimary : btnGhost}
          onClick={() => setView(view === 'reminders' ? 'day' : 'reminders')}
        >
          Recordatorios
        </button>
      </div>

      {view === 'day' && (
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full border px-3 py-1 text-sm ${
                filter === f.key ? 'border-primary text-primary' : 'border-line text-muted'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {error && <Notice kind="error">{error}</Notice>}

      {view === 'reminders' && (
        <p className="mb-4 text-sm text-muted">
          Toca «Recordar por WhatsApp»: se abre el chat con el mensaje listo (incluye el enlace para
          cancelar o cambiar) y la cita queda marcada como recordada. Los clientes con correo reciben
          el recordatorio automático si activaste el envío de correos.
        </p>
      )}

      {view === 'day' && items.length > 0 && (
        <p className="mb-4 text-sm text-muted">
          {active.length} {active.length === 1 ? 'cita activa' : 'citas activas'} · Ingreso estimado:{' '}
          <span className="font-semibold text-ink">{formatMoney(income, symbol, brand.locale)}</span>
        </p>
      )}

      {loading && items.length === 0 && <p className="text-muted">Cargando…</p>}
      {!loading && visible.length === 0 && (
        <p className="rounded-brand border border-dashed border-line p-8 text-center text-muted">
          {view === 'pending'
            ? 'No hay reservas pendientes.'
            : view === 'reminders'
              ? 'No hay citas en las próximas 48 horas.'
              : 'No hay citas para este día.'}
        </p>
      )}

      <ul className="space-y-3">
        {visible.map((a) => (
          <AppointmentCard
            key={a.id}
            a={a}
            tz={tz}
            symbol={symbol}
            multi={multi}
            showDate={view !== 'day'}
            onStatus={changeStatus}
            onMove={setMoving}
            onReminded={(id) => void onReminded(id)}
          />
        ))}
      </ul>

      {creating && (
        <CreateModal
          defaultDate={date}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false)
            setRefresh((r) => r + 1)
          }}
        />
      )}
      {moving && (
        <MoveModal
          appt={moving}
          onClose={() => setMoving(null)}
          onMoved={() => {
            setMoving(null)
            setRefresh((r) => r + 1)
          }}
        />
      )}
    </div>
  )
}
