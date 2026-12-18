import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { brand } from '../brand.config'
import { useBusiness } from '../context/BusinessContext'
import { formatMoney } from '../lib/time'
import type { Service, Staff, StaffService } from '../lib/types'
import {
  adminError,
  deleteService,
  listAllServices,
  listAllStaff,
  listAllStaffServices,
  saveService,
  setServiceActive,
} from './adminApi'
import { btnDanger, btnGhost, btnPrimary, Field, ImageField, inputCls, Modal, Notice, Toggle } from './ui'

interface Form {
  id?: string
  name: string
  description: string
  category: string
  price: string
  duration: string
  sortOrder: string
  active: boolean
  photoUrl: string | null
  staffIds: string[]
}

export default function AdminServices() {
  const { settings, reload } = useBusiness()
  const symbol = settings?.currency_symbol ?? 'Bs'
  const [services, setServices] = useState<Service[]>([])
  const [staff, setStaff] = useState<Staff[]>([])
  const [links, setLinks] = useState<StaffService[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [s, st, l] = await Promise.all([listAllServices(), listAllStaff(), listAllStaffServices()])
      setServices(s)
      setStaff(st)
      setLinks(l)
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

  const categories = [...new Set(services.map((s) => s.category).filter((c): c is string => !!c))]

  function openNew() {
    setFormError(null)
    setForm({
      name: '',
      description: '',
      category: '',
      price: '',
      duration: '30',
      sortOrder: String((services[services.length - 1]?.sort_order ?? 0) + 1),
      active: true,
      photoUrl: null,
      staffIds: staff.filter((s) => s.active).map((s) => s.id),
    })
  }

  function openEdit(s: Service) {
    setFormError(null)
    setForm({
      id: s.id,
      name: s.name,
      description: s.description ?? '',
      category: s.category ?? '',
      price: String(s.price),
      duration: String(s.duration_min),
      sortOrder: String(s.sort_order),
      active: s.active,
      photoUrl: s.photo_url,
      staffIds: links.filter((l) => l.service_id === s.id).map((l) => l.staff_id),
    })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    const price = Number(form.price.replace(',', '.'))
    const duration = parseInt(form.duration, 10)
    if (form.name.trim().length < 2) return setFormError('Escribe el nombre del servicio.')
    if (!Number.isFinite(price) || price < 0) return setFormError('El precio no es válido.')
    if (!Number.isFinite(duration) || duration <= 0) return setFormError('La duración debe ser mayor a 0 minutos.')
    if (form.active && form.staffIds.length === 0)
      return setFormError('Elige al menos un profesional que realice este servicio, o desactívalo.')
    setBusy(true)
    setFormError(null)
    try {
      await saveService(
        {
          id: form.id,
          name: form.name.trim(),
          description: form.description.trim() || null,
          category: form.category.trim() || null,
          price,
          duration_min: duration,
          photo_url: form.photoUrl,
          active: form.active,
          sort_order: parseInt(form.sortOrder, 10) || 0,
        },
        form.staffIds,
      )
      setForm(null)
      await Promise.all([load(), reload()])
    } catch (err) {
      setFormError(adminError(err))
    } finally {
      setBusy(false)
    }
  }

  async function toggleActive(s: Service) {
    try {
      await setServiceActive(s.id, !s.active)
      await Promise.all([load(), reload()])
    } catch (e) {
      setError(adminError(e))
    }
  }

  async function remove() {
    if (!form?.id) return
    if (!window.confirm('¿Eliminar este servicio definitivamente?')) return
    setBusy(true)
    try {
      await deleteService(form.id)
      setForm(null)
      await Promise.all([load(), reload()])
    } catch (err) {
      setFormError(adminError(err))
    } finally {
      setBusy(false)
    }
  }

  function toggleStaff(id: string) {
    setForm((f) =>
      f
        ? { ...f, staffIds: f.staffIds.includes(id) ? f.staffIds.filter((x) => x !== id) : [...f.staffIds, id] }
        : f,
    )
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Servicios</h1>
        <button type="button" className={btnPrimary} onClick={openNew}>
          + Nuevo servicio
        </button>
      </div>
      <p className="mb-4 text-sm text-muted">
        Los combos (por ejemplo «Corte + barba») se crean aquí como un servicio más, con su propia
        duración y precio.
      </p>

      {error && <Notice kind="error">{error}</Notice>}
      {loading && <p className="text-muted">Cargando…</p>}

      <ul className="space-y-3">
        {services.map((s) => (
          <li
            key={s.id}
            className={`flex items-center gap-4 rounded-brand border border-line bg-surface p-3 ${
              s.active ? '' : 'opacity-60'
            }`}
          >
            {s.photo_url ? (
              <img src={s.photo_url} alt={s.name} className="h-16 w-16 rounded-brand object-cover" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-brand bg-primary/10 font-display text-2xl text-primary">
                {s.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{s.name}</p>
              <p className="text-sm text-muted">
                {formatMoney(s.price, symbol, brand.locale)} · {s.duration_min} min
                {s.category ? ` · ${s.category}` : ''}
              </p>
              {!s.active && <p className="text-xs text-amber-500">Oculto para los clientes</p>}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" className={`${btnGhost} text-sm`} onClick={() => openEdit(s)}>
                Editar
              </button>
              <button type="button" className={`${btnGhost} text-sm`} onClick={() => void toggleActive(s)}>
                {s.active ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {form && (
        <Modal title={form.id ? 'Editar servicio' : 'Nuevo servicio'} onClose={() => setForm(null)}>
          <form onSubmit={submit} className="space-y-4">
            {formError && <Notice kind="error">{formError}</Notice>}
            <ImageField value={form.photoUrl} folder="services" onChange={(url) => setForm({ ...form, photoUrl: url })} />
            <Field label="Nombre">
              <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </Field>
            <Field label="Descripción (opcional)">
              <textarea className={inputCls} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
            <Field label="Categoría (opcional)" hint="Agrupa los servicios en la portada: Cabello, Barba, Color, Combos…">
              <input className={inputCls} list="categories" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              <datalist id="categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label={`Precio (${symbol})`}>
                <input className={inputCls} inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
              </Field>
              <Field label="Duración (min)">
                <input className={inputCls} inputMode="numeric" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} required />
              </Field>
              <Field label="Orden">
                <input className={inputCls} inputMode="numeric" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
              </Field>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold">¿Quién realiza este servicio?</p>
              <div className="space-y-2">
                {staff.map((s) => (
                  <Toggle
                    key={s.id}
                    checked={form.staffIds.includes(s.id)}
                    onChange={() => toggleStaff(s.id)}
                    label={s.name + (s.active ? '' : ' (inactivo)')}
                  />
                ))}
              </div>
            </div>

            <Toggle
              checked={form.active}
              onChange={(v) => setForm({ ...form, active: v })}
              label="Visible para los clientes"
            />

            <div className="flex gap-3">
              <button type="submit" disabled={busy} className={`${btnPrimary} flex-1 py-3`}>
                {busy ? 'Guardando…' : 'Guardar'}
              </button>
              {form.id && (
                <button type="button" disabled={busy} onClick={() => void remove()} className={btnDanger}>
                  Eliminar
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
