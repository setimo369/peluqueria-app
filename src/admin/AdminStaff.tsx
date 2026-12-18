import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useBusiness } from '../context/BusinessContext'
import type { Service, Staff, StaffService } from '../lib/types'
import {
  adminError,
  deleteStaff,
  listAllServices,
  listAllStaff,
  listAllStaffServices,
  saveStaff,
  setStaffActive,
} from './adminApi'
import { btnDanger, btnGhost, btnPrimary, Field, ImageField, inputCls, Modal, Notice, Toggle } from './ui'

interface Form {
  id?: string
  name: string
  bio: string
  sortOrder: string
  active: boolean
  photoUrl: string | null
  serviceIds: string[]
  copyHours: boolean
}

export default function AdminStaff() {
  const { settings, reload } = useBusiness()
  const [staff, setStaff] = useState<Staff[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [links, setLinks] = useState<StaffService[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [st, sv, l] = await Promise.all([listAllStaff(), listAllServices(), listAllStaffServices()])
      setStaff(st)
      setServices(sv)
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

  const activeCount = staff.filter((s) => s.active).length

  function openNew() {
    setFormError(null)
    setForm({
      name: '',
      bio: '',
      sortOrder: String((staff[staff.length - 1]?.sort_order ?? 0) + 1),
      active: true,
      photoUrl: null,
      serviceIds: services.filter((s) => s.active).map((s) => s.id),
      copyHours: staff.length > 0,
    })
  }

  function openEdit(s: Staff) {
    setFormError(null)
    setForm({
      id: s.id,
      name: s.name,
      bio: s.bio ?? '',
      sortOrder: String(s.sort_order),
      active: s.active,
      photoUrl: s.photo_url,
      serviceIds: links.filter((l) => l.staff_id === s.id).map((l) => l.service_id),
      copyHours: false,
    })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    if (form.name.trim().length < 2) return setFormError('Escribe el nombre del profesional.')
    setBusy(true)
    setFormError(null)
    try {
      await saveStaff(
        {
          id: form.id,
          name: form.name.trim(),
          bio: form.bio.trim() || null,
          photo_url: form.photoUrl,
          active: form.active,
          sort_order: parseInt(form.sortOrder, 10) || 0,
        },
        form.serviceIds,
        form.copyHours && staff[0] ? staff[0].id : null,
      )
      setForm(null)
      await Promise.all([load(), reload()])
    } catch (err) {
      setFormError(adminError(err))
    } finally {
      setBusy(false)
    }
  }

  async function toggleActive(s: Staff) {
    if (s.active && activeCount <= 1) {
      setError('Debe quedar al menos un profesional activo.')
      return
    }
    try {
      await setStaffActive(s.id, !s.active)
      await Promise.all([load(), reload()])
    } catch (e) {
      setError(adminError(e))
    }
  }

  async function remove() {
    if (!form?.id) return
    if (staff.length <= 1) return setFormError('No puedes eliminar al único profesional.')
    if (!window.confirm('¿Eliminar a este profesional? Se borrarán también sus horarios.')) return
    setBusy(true)
    try {
      await deleteStaff(form.id)
      setForm(null)
      await Promise.all([load(), reload()])
    } catch (err) {
      setFormError(adminError(err))
    } finally {
      setBusy(false)
    }
  }

  function toggleService(id: string) {
    setForm((f) =>
      f
        ? {
            ...f,
            serviceIds: f.serviceIds.includes(id) ? f.serviceIds.filter((x) => x !== id) : [...f.serviceIds, id],
          }
        : f,
    )
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Equipo</h1>
        <button type="button" className={btnPrimary} onClick={openNew}>
          + Nuevo profesional
        </button>
      </div>

      {settings && !settings.multi_staff && (
        <Notice kind="info">
          Los clientes no eligen profesional porque la opción «Varios profesionales» está desactivada
          en Ajustes. Si agregas más personas, actívala para que puedan elegir.
        </Notice>
      )}
      {error && <Notice kind="error">{error}</Notice>}
      {loading && <p className="text-muted">Cargando…</p>}

      <ul className="space-y-3">
        {staff.map((s) => (
          <li
            key={s.id}
            className={`flex items-center gap-4 rounded-brand border border-line bg-surface p-3 ${
              s.active ? '' : 'opacity-60'
            }`}
          >
            {s.photo_url ? (
              <img src={s.photo_url} alt={s.name} className="h-14 w-14 rounded-full object-cover" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 font-display text-xl text-primary">
                {s.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{s.name}</p>
              <p className="truncate text-sm text-muted">
                {links.filter((l) => l.staff_id === s.id).length} servicios
                {s.bio ? ` · ${s.bio}` : ''}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" className={`${btnGhost} text-sm`} onClick={() => openEdit(s)}>
                Editar
              </button>
              <button type="button" className={`${btnGhost} text-sm`} onClick={() => void toggleActive(s)}>
                {s.active ? 'Desactivar' : 'Activar'}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {form && (
        <Modal title={form.id ? 'Editar profesional' : 'Nuevo profesional'} onClose={() => setForm(null)}>
          <form onSubmit={submit} className="space-y-4">
            {formError && <Notice kind="error">{formError}</Notice>}
            <ImageField value={form.photoUrl} folder="staff" onChange={(url) => setForm({ ...form, photoUrl: url })} />
            <Field label="Nombre">
              <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </Field>
            <Field label="Descripción corta (opcional)" hint="Por ejemplo: Especialista en color">
              <input className={inputCls} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            </Field>
            <Field label="Orden">
              <input className={inputCls} inputMode="numeric" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </Field>

            <div>
              <p className="mb-2 text-sm font-semibold">Servicios que realiza</p>
              <div className="space-y-2">
                {services.map((s) => (
                  <Toggle
                    key={s.id}
                    checked={form.serviceIds.includes(s.id)}
                    onChange={() => toggleService(s.id)}
                    label={s.name + (s.active ? '' : ' (oculto)')}
                  />
                ))}
              </div>
            </div>

            {!form.id && staff.length > 0 && (
              <Toggle
                checked={form.copyHours}
                onChange={(v) => setForm({ ...form, copyHours: v })}
                label={`Copiar el horario de ${staff[0].name}`}
                hint="Sin horario, el profesional no aparece con horarios disponibles. Puedes ajustarlo en Horarios."
              />
            )}
            <Toggle
              checked={form.active}
              onChange={(v) => setForm({ ...form, active: v })}
              label="Activo (recibe citas)"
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
