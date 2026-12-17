import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { brand } from '../brand.config'
import Layout from '../components/Layout'
import SlotPicker, { type PickedSlot } from '../components/SlotPicker'
import StatusBadge from '../components/StatusBadge'
import { useBusiness } from '../context/BusinessContext'
import {
  cancelAppointmentByToken,
  friendlyError,
  getAppointmentByToken,
  getErrorCode,
  rescheduleAppointmentByToken,
} from '../lib/api'
import { downloadIcs } from '../lib/calendar'
import { capitalize, formatDate, formatMoney, formatTime, whatsappLink } from '../lib/time'
import type { AppointmentView } from '../lib/types'

type Mode = 'view' | 'reschedule' | 'confirmCancel'
type Load = 'loading' | 'ready' | 'notfound' | 'error'

export default function AppointmentPage() {
  const { token = '' } = useParams()
  const { settings, loading: settingsLoading } = useBusiness()

  const [appt, setAppt] = useState<AppointmentView | null>(null)
  const [load, setLoad] = useState<Load>('loading')
  const [mode, setMode] = useState<Mode>('view')
  const [newSlot, setNewSlot] = useState<PickedSlot | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const tz = settings?.timezone ?? 'America/La_Paz'
  const symbol = settings?.currency_symbol ?? 'Bs'

  const fetchAppointment = useCallback(async () => {
    try {
      const data = await getAppointmentByToken(token)
      setAppt(data)
      setLoad(data ? 'ready' : 'notfound')
    } catch (e) {
      console.error(e)
      setLoad('error')
    }
  }, [token])

  useEffect(() => {
    void fetchAppointment()
  }, [fetchAppointment])

  async function doCancel() {
    setBusy(true)
    setMessage(null)
    try {
      await cancelAppointmentByToken(token)
      setMode('view')
      setMessage({ ok: true, text: 'Tu cita fue cancelada.' })
      await fetchAppointment()
    } catch (e) {
      setMessage({ ok: false, text: friendlyError(e) })
      setMode('view')
    } finally {
      setBusy(false)
    }
  }

  async function doReschedule() {
    if (!newSlot) return
    setBusy(true)
    setMessage(null)
    try {
      await rescheduleAppointmentByToken(token, newSlot.iso)
      setMode('view')
      setNewSlot(null)
      setMessage({ ok: true, text: 'Listo, cambiamos tu cita al nuevo horario.' })
      await fetchAppointment()
    } catch (e) {
      setMessage({ ok: false, text: friendlyError(e) })
      if (getErrorCode(e) === 'SLOT_NOT_AVAILABLE') {
        setNewSlot(null)
        setRefreshKey((k) => k + 1)
      } else {
        setMode('view')
      }
    } finally {
      setBusy(false)
    }
  }

  if (load === 'loading' || settingsLoading) {
    return (
      <Layout title="Tu cita">
        <p className="text-muted">Cargando…</p>
      </Layout>
    )
  }
  if (load === 'notfound' || !appt) {
    return (
      <Layout title="Cita no encontrada">
        <p className="mb-6 text-muted">Revisa que el enlace esté completo o reserva una nueva cita.</p>
        <Link to="/reservar" className="rounded-brand bg-primary px-6 py-3 font-semibold text-primary-ink">
          Reservar cita
        </Link>
      </Layout>
    )
  }
  if (load === 'error') {
    return (
      <Layout title="Tu cita">
        <p className="text-red-500">No pudimos cargar tu cita. Inténtalo de nuevo.</p>
      </Layout>
    )
  }

  const active = appt.status === 'pending' || appt.status === 'confirmed'
  const when = `${capitalize(formatDate(appt.starts_at, tz, brand.locale))} · ${formatTime(appt.starts_at, tz, brand.locale)}`

  return (
    <Layout title="Tu cita">
      {message && (
        <p
          className={`mb-4 rounded-brand border p-3 text-sm ${
            message.ok
              ? 'border-green-500/40 bg-green-500/10 text-green-500'
              : 'border-red-500/40 bg-red-500/10 text-red-500'
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="mb-6 rounded-brand border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-lg font-semibold">{appt.service_name}</p>
          <StatusBadge status={appt.status} />
        </div>
        <p className="text-sm">{when}</p>
        {settings?.multi_staff && (
          <p className="text-sm text-muted">Con {appt.staff_name}</p>
        )}
        <p className="text-sm text-muted">A nombre de {appt.client_name}</p>
        <p className="mt-2 font-semibold text-primary">
          {formatMoney(appt.price, symbol, brand.locale)}
        </p>
      </div>

      {active && mode === 'view' && (
        <div className="flex flex-col gap-3">
          {appt.can_modify ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setMessage(null)
                  setMode('reschedule')
                }}
                className="rounded-brand bg-primary px-6 py-3 font-semibold text-primary-ink"
              >
                Cambiar fecha u hora
              </button>
              <button
                type="button"
                onClick={() => {
                  setMessage(null)
                  setMode('confirmCancel')
                }}
                className="rounded-brand border border-red-500/60 px-6 py-3 font-semibold text-red-500"
              >
                Cancelar cita
              </button>
            </>
          ) : (
            <p className="rounded-brand border border-line bg-surface p-4 text-sm text-muted">
              Ya pasó el tiempo límite para cancelar o cambiar esta cita desde la app
              {settings?.cancel_limit_hours ? ` (${settings.cancel_limit_hours} h antes)` : ''}.
              Escríbenos por WhatsApp y lo resolvemos.
            </p>
          )}
          <button
            type="button"
            onClick={() =>
              downloadIcs({
                uid: appt.appointment_id,
                title: `${appt.service_name} - ${brand.name}`,
                description: `Administra tu cita: ${window.location.href}`,
                location: settings?.address ?? undefined,
                startsAt: appt.starts_at,
                endsAt: appt.ends_at,
              })
            }
            className="rounded-brand border border-primary px-6 py-3 font-semibold text-primary"
          >
            Agregar al calendario (con recordatorio)
          </button>
          {settings?.whatsapp && (
            <a
              href={whatsappLink(
                settings.whatsapp,
                `Hola, soy ${appt.client_name}. Consulta sobre mi cita de ${appt.service_name} (${when}).`,
              )}
              target="_blank"
              rel="noreferrer"
              className="rounded-brand border border-line px-6 py-3 text-center font-semibold"
            >
              Escribir por WhatsApp
            </a>
          )}
        </div>
      )}

      {mode === 'confirmCancel' && (
        <div className="rounded-brand border border-red-500/40 bg-red-500/10 p-4">
          <p className="mb-4 font-semibold">¿Seguro que quieres cancelar esta cita?</p>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={doCancel}
              className="flex-1 rounded-brand bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
            >
              {busy ? 'Cancelando…' : 'Sí, cancelar'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode('view')}
              className="flex-1 rounded-brand border border-line px-4 py-2 font-semibold"
            >
              No, volver
            </button>
          </div>
        </div>
      )}

      {mode === 'reschedule' && (
        <div>
          <h2 className="mb-4 text-lg font-bold">Elige el nuevo horario</h2>
          <SlotPicker
            serviceId={appt.service_id}
            staffId={null}
            excludeAppointmentId={appt.appointment_id}
            selectedIso={newSlot?.iso ?? null}
            refreshKey={refreshKey}
            onSelect={setNewSlot}
          />
          {newSlot && (
            <p className="mt-4 text-sm">
              Nuevo horario:{' '}
              <span className="font-semibold">
                {capitalize(formatDate(newSlot.iso, tz, brand.locale))} ·{' '}
                {formatTime(newSlot.iso, tz, brand.locale)}
              </span>
            </p>
          )}
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              disabled={!newSlot || busy}
              onClick={doReschedule}
              className="flex-1 rounded-brand bg-primary px-4 py-3 font-semibold text-primary-ink disabled:opacity-50"
            >
              {busy ? 'Guardando…' : 'Confirmar cambio'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMode('view')
                setNewSlot(null)
              }}
              className="flex-1 rounded-brand border border-line px-4 py-3 font-semibold"
            >
              Volver
            </button>
          </div>
        </div>
      )}

      {!active && (
        <Link
          to="/reservar"
          className="inline-block rounded-brand bg-primary px-6 py-3 font-semibold text-primary-ink"
        >
          Reservar una nueva cita
        </Link>
      )}
    </Layout>
  )
}
