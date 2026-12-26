import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { brand } from '../brand.config'
import InstallButton from '../components/InstallButton'
import Layout from '../components/Layout'
import SlotPicker, { type PickedSlot } from '../components/SlotPicker'
import { useBusiness } from '../context/BusinessContext'
import { bookAppointment, friendlyError, getErrorCode } from '../lib/api'
import { downloadIcs } from '../lib/calendar'
import { normalizePhone } from '../lib/phone'
import { saveToken } from '../lib/storage'
import { capitalize, formatDate, formatMoney, formatTime, whatsappLink } from '../lib/time'
import type { BookingResult, Staff } from '../lib/types'

type Step = 'service' | 'staff' | 'time' | 'details' | 'done'

const inputCls =
  'w-full rounded-brand border border-line bg-surface px-3 py-2 text-ink placeholder:text-muted focus:border-primary focus:outline-none'

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <span className="text-muted">{label}</span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  )
}

export default function Book() {
  const { settings, services, staff, staffServices, loading, error } = useBusiness()
  const [params] = useSearchParams()

  const [step, setStep] = useState<Step>('service')
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [staffId, setStaffId] = useState<string | null>(null) // null = cualquiera
  const [slot, setSlot] = useState<PickedSlot | null>(null)
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', notes: '' })
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [result, setResult] = useState<BookingResult | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [copied, setCopied] = useState(false)

  const tz = settings?.timezone ?? 'America/La_Paz'
  const symbol = settings?.currency_symbol ?? 'Bs'
  const multi = settings?.multi_staff ?? false

  const eligibleFor = (id: string): Staff[] => {
    const ids = new Set(staffServices.filter((s) => s.service_id === id).map((s) => s.staff_id))
    return staff.filter((s) => ids.has(s.id))
  }
  const needsStaffStep = (id: string | null) =>
    multi && id !== null && eligibleFor(id).length > 1

  const service = services.find((s) => s.id === serviceId) ?? null
  const order = useMemo<Step[]>(
    () => ['service', ...(needsStaffStep(serviceId) ? (['staff'] as Step[]) : []), 'time', 'details'],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [serviceId, multi, staff, staffServices],
  )

  // Si llega desde el catálogo con ?servicio=ID, se salta el primer paso
  useEffect(() => {
    const id = params.get('servicio')
    if (!id || serviceId || !settings || services.length === 0) return
    if (services.some((s) => s.id === id)) {
      setServiceId(id)
      setStep(needsStaffStep(id) ? 'staff' : 'time')
    }
  }, [params, serviceId, settings, services, staff, staffServices])

  function go(next: Step) {
    setFormError(null)
    setStep(next)
  }

  function back() {
    const idx = order.indexOf(step)
    if (idx > 0) go(order[idx - 1])
  }

  function chooseService(id: string) {
    setServiceId(id)
    setStaffId(null)
    setSlot(null)
    go(needsStaffStep(id) ? 'staff' : 'time')
  }

  function chooseStaff(id: string | null) {
    setStaffId(id)
    setSlot(null)
    go('time')
  }

  function chooseSlot(s: PickedSlot) {
    setSlot(s)
    go('details')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!service || !slot) return
    const fullName = form.fullName.trim()
    const phone = normalizePhone(form.phone, brand.countryCode)
    if (fullName.length < 2) {
      setFormError('Escribe tu nombre completo.')
      return
    }
    if (phone.length < 7) {
      setFormError('Escribe un número de teléfono válido.')
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await bookAppointment({
        serviceId: service.id,
        startsAt: slot.iso,
        fullName,
        phone,
        email: form.email.trim() || undefined,
        notes: form.notes.trim() || undefined,
        staffId,
      })
      saveToken(res.manage_token)
      setResult(res)
      setStep('done')
    } catch (err) {
      const message = friendlyError(err)
      if (getErrorCode(err) === 'SLOT_NOT_AVAILABLE') {
        // Alguien tomó esa hora justo antes: volver a elegir
        setSlot(null)
        setRefreshKey((k) => k + 1)
        setStep('time')
      }
      setFormError(message)
    } finally {
      setSubmitting(false)
    }
  }

  async function copyLink() {
    if (!result) return
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/cita/${result.manage_token}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // el navegador no permitió copiar; el enlace sigue visible en "Ver mi cita"
    }
  }

  if (loading) {
    return (
      <Layout title="Reservar cita">
        <p className="text-muted">Cargando…</p>
      </Layout>
    )
  }
  if (error || !settings) {
    return (
      <Layout title="Reservar cita">
        <p className="text-red-500">{error ?? 'No se pudo cargar la información.'}</p>
      </Layout>
    )
  }

  // ---------- Reserva hecha ----------
  if (step === 'done' && result && service) {
    const link = `${window.location.origin}/cita/${result.manage_token}`
    const staffName = staff.find((s) => s.id === result.staff_id)?.name
    const confirmed = settings.auto_confirm
    return (
      <Layout title={confirmed ? '¡Cita confirmada!' : '¡Reserva recibida!'}>
        <p className="mb-6 text-muted">
          {confirmed
            ? 'Te esperamos. Guarda tu enlace para cancelar o cambiar la cita cuando lo necesites.'
            : 'El negocio confirmará tu cita pronto. Guarda tu enlace para ver el estado, cancelar o cambiar.'}
        </p>
        <div className="mb-6 rounded-brand border border-line bg-surface p-4">
          <Row label="Servicio" value={service.name} />
          {multi && staffName && <Row label="Profesional" value={staffName} />}
          <Row label="Fecha" value={capitalize(formatDate(result.starts_at, tz, brand.locale))} />
          <Row label="Hora" value={formatTime(result.starts_at, tz, brand.locale)} />
          <Row label="Precio" value={formatMoney(service.price, symbol, brand.locale)} />
        </div>
        <div className="flex flex-col gap-3">
          <Link
            to={`/cita/${result.manage_token}`}
            className="rounded-brand bg-primary px-6 py-3 text-center font-semibold text-primary-ink"
          >
            Ver, cambiar o cancelar mi cita
          </Link>
          <button
            type="button"
            onClick={() =>
              downloadIcs({
                uid: result.appointment_id,
                title: `${service.name} - ${brand.name}`,
                description: `Administra tu cita: ${link}`,
                location: settings.address ?? undefined,
                startsAt: result.starts_at,
                endsAt: result.ends_at,
              })
            }
            className="rounded-brand border border-primary px-6 py-3 font-semibold text-primary"
          >
            Agregar al calendario (con recordatorio)
          </button>
          <button
            type="button"
            onClick={copyLink}
            className="rounded-brand border border-line px-6 py-3 font-semibold"
          >
            {copied ? '¡Enlace copiado!' : 'Copiar mi enlace'}
          </button>
          {settings.whatsapp && (
            <a
              href={whatsappLink(
                settings.whatsapp,
                `Hola, reservé ${service.name} para el ${formatDate(result.starts_at, tz, brand.locale)} a las ${formatTime(result.starts_at, tz, brand.locale)}.`,
              )}
              target="_blank"
              rel="noreferrer"
              className="rounded-brand border border-line px-6 py-3 text-center font-semibold"
            >
              Avisar por WhatsApp
            </a>
          )}
          <InstallButton className="w-full" />
        </div>
      </Layout>
    )
  }

  const stepIndex = Math.max(order.indexOf(step), 0)
  const stepTitles: Record<Step, string> = {
    service: '¿Qué servicio quieres?',
    staff: '¿Con quién?',
    time: 'Elige día y hora',
    details: 'Tus datos',
    done: '',
  }

  return (
    <Layout title={stepTitles[step]}>
      <div className="mb-4 flex items-center justify-between text-sm text-muted">
        {step !== 'service' ? (
          <button type="button" onClick={back} className="underline">
            ← Atrás
          </button>
        ) : (
          <span />
        )}
        <span>
          Paso {stepIndex + 1} de {order.length}
        </span>
      </div>

      {formError && (
        <p className="mb-4 rounded-brand border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-500">
          {formError}
        </p>
      )}

      {step !== 'service' && service && (() => { const selectedStaff = staff.find((s) => s.id === staffId); const numMatch = service.name.match(/^(#?\d+)/); const badgeText = numMatch ? (numMatch[1].startsWith('#') ? numMatch[1] : `#${numMatch[1]}`) : service.category; return (<div className="mx-auto mb-5 max-w-[230px] overflow-hidden rounded-brand border border-line bg-surface shadow-md"><div className="relative">{service.photo_url ? (<img src={service.photo_url} alt={service.name} className="aspect-square w-full object-cover object-top" />) : (<div className="flex h-56 w-full items-center justify-center bg-primary/10 font-display text-5xl text-primary">{service.name.charAt(0).toUpperCase()}</div>)}{badgeText && (<span className="absolute left-3 top-3 rounded-md bg-primary px-2.5 py-1 text-xs font-bold text-primary-ink shadow">{badgeText}</span>)}</div><div className="flex items-end justify-between gap-2 p-3"><div><h2 className="text-base font-bold text-ink leading-tight">{service.name}</h2><p className="mt-0.5 text-xs text-muted">{service.duration_min} min{selectedStaff ? ` • ${selectedStaff.name}` : multi ? ' • Cualquier barbero' : ''}</p></div><p className="whitespace-nowrap text-base font-bold text-primary">{formatMoney(service.price, symbol, brand.locale)}</p></div></div>); })()}

      {step === 'service' && (
        <ul className="space-y-3">
          {services.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => chooseService(s.id)}
                className="flex w-full items-center justify-between gap-3 rounded-brand border border-line bg-surface p-4 text-left hover:border-primary"
              >
                <div>
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-sm text-muted">{s.duration_min} min</p>
                </div>
                <p className="font-semibold text-primary">
                  {formatMoney(s.price, symbol, brand.locale)}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 'staff' && serviceId && (
        <ul className="space-y-3">
          <li>
            <button
              type="button"
              onClick={() => chooseStaff(null)}
              className="w-full rounded-brand border border-line bg-surface p-4 text-left hover:border-primary"
            >
              <p className="font-semibold">Cualquier profesional</p>
              <p className="text-sm text-muted">Te asignamos al primero disponible</p>
            </button>
          </li>
          {eligibleFor(serviceId).map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => chooseStaff(m.id)}
                className="flex w-full items-center gap-4 rounded-brand border border-line bg-surface p-4 text-left hover:border-primary"
              >
                {m.photo_url ? (
                  <img src={m.photo_url} alt={m.name} className="h-12 w-12 rounded-full object-cover" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 font-display text-xl text-primary">
                    {m.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="font-semibold">{m.name}</p>
                  {m.bio && <p className="text-sm text-muted">{m.bio}</p>}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 'time' && serviceId && (
        <SlotPicker
          serviceId={serviceId}
          staffId={staffId}
          selectedIso={slot?.iso ?? null}
          refreshKey={refreshKey}
          onSelect={chooseSlot}
        />
      )}

      {step === 'details' && service && slot && (
        <form onSubmit={submit} className="space-y-4">
          <div className="rounded-brand border border-line bg-surface p-4">
            <Row label="Fecha" value={capitalize(formatDate(slot.iso, tz, brand.locale))} />
            <Row label="Hora" value={formatTime(slot.iso, tz, brand.locale)} />
            {multi && (
              <Row
                label="Profesional"
                value={staff.find((s) => s.id === staffId)?.name ?? 'Primero disponible'}
              />
            )}
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Nombre completo *</span>
            <input
              className={inputCls}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              autoComplete="name"
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Teléfono / WhatsApp *</span>
            <input
              className={inputCls}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              inputMode="tel"
              autoComplete="tel"
              placeholder="Ej: 70012345"
              required
            />
            <span className="mt-1 block text-xs text-muted">
              Si no escribes el código de país, usamos +{brand.countryCode}.
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Correo (opcional)</span>
            <input
              className={inputCls}
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              autoComplete="email"
              placeholder="Para enviarte recordatorios"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Notas (opcional)</span>
            <textarea
              className={inputCls}
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-brand bg-primary px-6 py-3 font-semibold text-primary-ink disabled:opacity-60"
          >
            {submitting ? 'Reservando…' : 'Confirmar reserva'}
          </button>
        </form>
      )}
    </Layout>
  )
}



