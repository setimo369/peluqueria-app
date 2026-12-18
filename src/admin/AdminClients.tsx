import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { brand } from '../brand.config'
import StatusBadge from '../components/StatusBadge'
import { useBusiness } from '../context/BusinessContext'
import { capitalize, formatDate, formatMoney, formatTime, whatsappLink } from '../lib/time'
import type { ClientAppointment, ClientRow } from '../lib/types'
import { adminError, listClientAppointments, listClients, updateClient } from './adminApi'
import { btnGhost, btnPrimary, Field, inputCls, Modal, Notice } from './ui'

function ClientModal({
  client,
  onClose,
  onSaved,
}: {
  client: ClientRow
  onClose: () => void
  onSaved: () => void
}) {
  const { settings } = useBusiness()
  const tz = settings?.timezone ?? 'America/La_Paz'
  const symbol = settings?.currency_symbol ?? 'Bs'
  const [name, setName] = useState(client.full_name)
  const [email, setEmail] = useState(client.email ?? '')
  const [notes, setNotes] = useState(client.notes ?? '')
  const [history, setHistory] = useState<ClientAppointment[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listClientAppointments(client.id)
      .then(setHistory)
      .catch((e) => setError(adminError(e)))
  }, [client.id])

  const stats = useMemo(() => {
    const done = history.filter((h) => h.status === 'completed')
    return {
      total: history.length,
      completed: done.length,
      noShow: history.filter((h) => h.status === 'no_show').length,
      cancelled: history.filter((h) => h.status === 'cancelled').length,
      spent: done.reduce((s, h) => s + Number(h.price), 0),
    }
  }, [history])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return setError('Escribe el nombre del cliente.')
    setBusy(true)
    setError(null)
    try {
      await updateClient(client.id, {
        full_name: name.trim(),
        email: email.trim() || null,
        notes: notes.trim() || null,
      })
      onSaved()
    } catch (err) {
      setError(adminError(err))
      setBusy(false)
    }
  }

  return (
    <Modal title={client.full_name} onClose={onClose}>
      {error && <Notice kind="error">{error}</Notice>}

      <div className="mb-4 grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
        {[
          ['Citas', stats.total],
          ['Completadas', stats.completed],
          ['No asistió', stats.noShow],
          ['Canceladas', stats.cancelled],
        ].map(([label, value]) => (
          <div key={label} className="rounded-brand border border-line bg-bg p-2">
            <p className="text-lg font-bold text-primary">{value}</p>
            <p className="text-xs text-muted">{label}</p>
          </div>
        ))}
      </div>
      <p className="mb-4 text-sm text-muted">
        Total gastado (citas completadas):{' '}
        <span className="font-semibold text-ink">{formatMoney(stats.spent, symbol, brand.locale)}</span>
      </p>

      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <a href={`tel:+${client.phone}`} className={btnGhost}>
          Llamar
        </a>
        <a
          href={whatsappLink(client.phone, `Hola ${client.full_name}, te escribimos de ${brand.name}.`)}
          target="_blank"
          rel="noreferrer"
          className={btnGhost}
        >
          WhatsApp
        </a>
      </div>

      <form onSubmit={submit} className="mb-6 space-y-3">
        <Field label="Nombre">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Teléfono">
          <input className={inputCls} value={`+${client.phone}`} disabled />
        </Field>
        <Field label="Correo">
          <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Notas internas" hint="Preferencias, alergias, tipo de corte favorito… solo las ves tú.">
          <textarea className={inputCls} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
          {busy ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </form>

      <h3 className="mb-2 font-bold">Historial</h3>
      {history.length === 0 && <p className="text-sm text-muted">Sin citas registradas.</p>}
      <ul className="space-y-2">
        {history.map((h) => (
          <li key={h.id} className="flex items-center justify-between gap-2 rounded-brand border border-line bg-bg p-2 text-sm">
            <div>
              <p className="font-semibold">{h.services?.name}</p>
              <p className="text-muted">
                {capitalize(formatDate(h.starts_at, tz, brand.locale))} · {formatTime(h.starts_at, tz, brand.locale)}
                {settings?.multi_staff && h.staff?.name ? ` · ${h.staff.name}` : ''}
              </p>
            </div>
            <StatusBadge status={h.status} />
          </li>
        ))}
      </ul>
    </Modal>
  )
}

export default function AdminClients() {
  const { settings } = useBusiness()
  const tz = settings?.timezone ?? 'America/La_Paz'
  const [clients, setClients] = useState<ClientRow[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<ClientRow | null>(null)

  const load = useCallback(async () => {
    try {
      setClients(await listClients())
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

  const q = query.trim().toLowerCase()
  const digits = q.replace(/\D/g, '')
  const filtered = clients.filter(
    (c) => !q || c.full_name.toLowerCase().includes(q) || (digits.length > 0 && c.phone.includes(digits)),
  )

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Clientes</h1>
      <input
        className={`${inputCls} mb-4`}
        placeholder="Buscar por nombre o teléfono"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {error && <Notice kind="error">{error}</Notice>}
      {loading && <p className="text-muted">Cargando…</p>}
      {!loading && filtered.length === 0 && (
        <p className="rounded-brand border border-dashed border-line p-8 text-center text-muted">
          {clients.length === 0 ? 'Aún no hay clientes. Se registran solos con cada reserva.' : 'Sin resultados.'}
        </p>
      )}
      <p className="mb-2 text-sm text-muted">{filtered.length} clientes</p>
      <ul className="space-y-2">
        {filtered.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => setSelected(c)}
              className="flex w-full items-center justify-between gap-3 rounded-brand border border-line bg-surface p-3 text-left hover:border-primary"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold">{c.full_name}</p>
                <p className="text-sm text-muted">
                  +{c.phone} · desde {formatDate(c.created_at, tz, brand.locale)}
                </p>
              </div>
              <span className="whitespace-nowrap rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">
                {c.appointments[0]?.count ?? 0} citas
              </span>
            </button>
          </li>
        ))}
      </ul>

      {selected && (
        <ClientModal
          client={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null)
            void load()
          }}
        />
      )}
    </div>
  )
}
