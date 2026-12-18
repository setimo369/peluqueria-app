import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { brand } from '../brand.config'
import { useBusiness } from '../context/BusinessContext'
import { WEEKDAY_NAMES } from '../lib/schedule'
import {
  addDays,
  capitalize,
  formatDate,
  hhmmInTz,
  todayInTz,
  ymdInTz,
  zonedToIso,
} from '../lib/time'
import type { BlockedSlot, BusinessHour, Staff } from '../lib/types'
import {
  addBlock,
  adminError,
  deleteBlock,
  listAllHours,
  listAllStaff,
  listBlocks,
  replaceHours,
} from './adminApi'
import { btnDanger, btnGhost, btnPrimary, Field, inputCls, Notice, Toggle } from './ui'

interface Range {
  start: string
  end: string
}
type Week = Record<number, Range[]>

const ORDER = [1, 2, 3, 4, 5, 6, 0]
const emptyWeek = (): Week => ({ 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] })

function weekFromHours(rows: BusinessHour[]): Week {
  const week = emptyWeek()
  for (const r of rows) {
    week[r.weekday].push({ start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5) })
  }
  for (const d of ORDER) week[d].sort((a, b) => a.start.localeCompare(b.start))
  return week
}

function WeeklyHours({ staff, hours, onSaved }: { staff: Staff; hours: BusinessHour[]; onSaved: () => void }) {
  const { reload } = useBusiness()
  const [week, setWeek] = useState<Week>(() => weekFromHours(hours.filter((h) => h.staff_id === staff.id)))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  function update(day: number, ranges: Range[]) {
    setMessage(null)
    setWeek((w) => ({ ...w, [day]: ranges }))
  }

  function copyToAll(day: number) {
    setMessage(null)
    setWeek((w) => {
      const next = emptyWeek()
      for (const d of ORDER) next[d] = w[day].map((r) => ({ ...r }))
      return next
    })
  }

  async function save() {
    for (const d of ORDER) {
      const sorted = [...week[d]].sort((a, b) => a.start.localeCompare(b.start))
      for (let i = 0; i < sorted.length; i++) {
        if (!sorted[i].start || !sorted[i].end || sorted[i].end <= sorted[i].start) {
          setMessage({ ok: false, text: `${WEEKDAY_NAMES[d]}: la hora de cierre debe ser posterior a la de apertura.` })
          return
        }
        if (i > 0 && sorted[i].start < sorted[i - 1].end) {
          setMessage({ ok: false, text: `${WEEKDAY_NAMES[d]}: hay franjas que se cruzan.` })
          return
        }
      }
    }
    setBusy(true)
    setMessage(null)
    try {
      await replaceHours(
        staff.id,
        ORDER.flatMap((d) => week[d].map((r) => ({ weekday: d, start: r.start, end: r.end }))),
      )
      await Promise.all([reload(), Promise.resolve(onSaved())])
      setMessage({ ok: true, text: 'Horario guardado.' })
    } catch (e) {
      setMessage({ ok: false, text: adminError(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {message && <Notice kind={message.ok ? 'ok' : 'error'}>{message.text}</Notice>}
      <ul className="space-y-3">
        {ORDER.map((d) => (
          <li key={d} className="rounded-brand border border-line bg-surface p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-semibold">{WEEKDAY_NAMES[d]}</p>
              <div className="flex gap-3 text-sm">
                {week[d].length > 0 && (
                  <button type="button" className="text-muted underline" onClick={() => copyToAll(d)}>
                    Copiar a todos los días
                  </button>
                )}
                <button
                  type="button"
                  className="text-primary underline"
                  onClick={() =>
                    update(d, [...week[d], week[d].length ? { start: '15:00', end: '19:00' } : { start: '09:00', end: '13:00' }])
                  }
                >
                  + Franja
                </button>
              </div>
            </div>
            {week[d].length === 0 && <p className="text-sm text-muted">Cerrado</p>}
            <div className="space-y-2">
              {week[d].map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="time"
                    className={inputCls}
                    value={r.start}
                    aria-label="Apertura"
                    onChange={(e) => update(d, week[d].map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))}
                  />
                  <span className="text-muted">a</span>
                  <input
                    type="time"
                    className={inputCls}
                    value={r.end}
                    aria-label="Cierre"
                    onChange={(e) => update(d, week[d].map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    aria-label="Quitar franja"
                    className="px-2 text-xl text-red-500"
                    onClick={() => update(d, week[d].filter((_, j) => j !== i))}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">
        Para un descanso al mediodía, usa dos franjas (por ejemplo 09:00–13:00 y 15:00–19:00).
      </p>
      <button type="button" disabled={busy} onClick={() => void save()} className={`${btnPrimary} mt-4 w-full py-3`}>
        {busy ? 'Guardando…' : `Guardar horario de ${staff.name}`}
      </button>
    </div>
  )
}

function Blocks({ staff }: { staff: Staff[] }) {
  const { settings } = useBusiness()
  const tz = settings?.timezone ?? 'America/La_Paz'
  const today = todayInTz(tz)
  const [blocks, setBlocks] = useState<BlockedSlot[]>([])
  const [target, setTarget] = useState('') // '' = todo el negocio
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [allDay, setAllDay] = useState(true)
  const [timeFrom, setTimeFrom] = useState('12:00')
  const [timeTo, setTimeTo] = useState('14:00')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setBlocks(await listBlocks())
    } catch (e) {
      setError(adminError(e))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (to < from) return setError('La fecha final no puede ser anterior a la inicial.')
    if (!allDay && timeTo <= timeFrom && to === from)
      return setError('La hora final debe ser posterior a la inicial.')
    setBusy(true)
    setError(null)
    try {
      await addBlock({
        staffId: target || null,
        startsAt: zonedToIso(from, allDay ? '00:00' : timeFrom, tz),
        endsAt: allDay ? zonedToIso(addDays(to, 1), '00:00', tz) : zonedToIso(to, timeTo, tz),
        reason: reason.trim() || null,
      })
      setReason('')
      await load()
    } catch (err) {
      setError(adminError(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string) {
    if (!window.confirm('¿Quitar este bloqueo?')) return
    try {
      await deleteBlock(id)
      await load()
    } catch (e) {
      setError(adminError(e))
    }
  }

  function describe(b: BlockedSlot): string {
    const startDay = ymdInTz(b.starts_at, tz)
    const startTime = hhmmInTz(b.starts_at, tz)
    const endTime = hhmmInTz(b.ends_at, tz)
    const fullDays = startTime === '00:00' && endTime === '00:00'
    if (fullDays) {
      const lastDay = addDays(ymdInTz(b.ends_at, tz), -1)
      const first = capitalize(formatDate(b.starts_at, tz, brand.locale))
      return lastDay === startDay
        ? `${first} · todo el día`
        : `${first} al ${formatDate(zonedToIso(lastDay, '12:00', tz), tz, brand.locale)} · todo el día`
    }
    const endDay = ymdInTz(b.ends_at, tz)
    return endDay === startDay
      ? `${capitalize(formatDate(b.starts_at, tz, brand.locale))} · ${startTime} a ${endTime}`
      : `${capitalize(formatDate(b.starts_at, tz, brand.locale))} ${startTime} → ${formatDate(b.ends_at, tz, brand.locale)} ${endTime}`
  }

  return (
    <div>
      <p className="mb-4 text-sm text-muted">
        Bloquea feriados, vacaciones o un descanso puntual. Esos horarios dejan de ofrecerse a los
        clientes. Las citas que ya existan en ese rango no se cancelan solas.
      </p>
      {error && <Notice kind="error">{error}</Notice>}

      <form onSubmit={submit} className="mb-6 space-y-4 rounded-brand border border-line bg-surface p-4">
        <Field label="¿A quién aplica?">
          <select className={inputCls} value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Todo el negocio</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                Solo {s.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Desde">
            <input type="date" className={inputCls} value={from} min={today} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value) }} required />
          </Field>
          <Field label="Hasta">
            <input type="date" className={inputCls} value={to} min={from} onChange={(e) => setTo(e.target.value)} required />
          </Field>
        </div>
        <Toggle checked={allDay} onChange={setAllDay} label="Todo el día" />
        {!allDay && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Hora inicial">
              <input type="time" className={inputCls} value={timeFrom} onChange={(e) => setTimeFrom(e.target.value)} />
            </Field>
            <Field label="Hora final">
              <input type="time" className={inputCls} value={timeTo} onChange={(e) => setTimeTo(e.target.value)} />
            </Field>
          </div>
        )}
        <Field label="Motivo (opcional)">
          <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Feriado, vacaciones, trámite…" />
        </Field>
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
          {busy ? 'Guardando…' : 'Bloquear horario'}
        </button>
      </form>

      <h3 className="mb-3 font-bold">Bloqueos próximos</h3>
      {blocks.length === 0 && <p className="text-sm text-muted">No hay bloqueos activos.</p>}
      <ul className="space-y-2">
        {blocks.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-3 rounded-brand border border-line bg-surface p-3">
            <div className="min-w-0 text-sm">
              <p className="font-semibold">{describe(b)}</p>
              <p className="text-muted">
                {b.staff_id ? (staff.find((s) => s.id === b.staff_id)?.name ?? 'Profesional') : 'Todo el negocio'}
                {b.reason ? ` · ${b.reason}` : ''}
              </p>
            </div>
            <button type="button" className={`${btnDanger} text-sm`} onClick={() => void remove(b.id)}>
              Quitar
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function AdminHours() {
  const [tab, setTab] = useState<'hours' | 'blocks'>('hours')
  const [staff, setStaff] = useState<Staff[]>([])
  const [hours, setHours] = useState<BusinessHour[]>([])
  const [staffId, setStaffId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [st, h] = await Promise.all([listAllStaff(), listAllHours()])
      setStaff(st)
      setHours(h)
      setStaffId((cur) => cur ?? st[0]?.id ?? null)
      setError(null)
    } catch (e) {
      setError(adminError(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const current = staff.find((s) => s.id === staffId) ?? null

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Horarios</h1>
      <div className="mb-6 flex gap-2">
        <button type="button" className={tab === 'hours' ? btnPrimary : btnGhost} onClick={() => setTab('hours')}>
          Horario semanal
        </button>
        <button type="button" className={tab === 'blocks' ? btnPrimary : btnGhost} onClick={() => setTab('blocks')}>
          Bloqueos y feriados
        </button>
      </div>

      {error && <Notice kind="error">{error}</Notice>}
      {loading && <p className="text-muted">Cargando…</p>}

      {tab === 'hours' && current && (
        <>
          {staff.length > 1 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {staff.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStaffId(s.id)}
                  className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${
                    s.id === staffId ? 'border-primary bg-primary text-primary-ink' : 'border-line'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
          {/* key: reinicia el editor al cambiar de profesional */}
          <WeeklyHours key={current.id + hours.length} staff={current} hours={hours} onSaved={() => void load()} />
        </>
      )}

      {tab === 'blocks' && <Blocks staff={staff.filter((s) => s.active)} />}
    </div>
  )
}
