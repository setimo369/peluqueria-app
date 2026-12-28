import { useAuth } from './AuthContext'
import { useState, type FormEvent } from 'react'
import { useBusiness } from '../context/BusinessContext'
import { supabase } from '../lib/supabase'
import type { BusinessSettings } from '../lib/types'
import { adminError, saveSettings, uploadImage } from './adminApi'
import { btnGhost, btnPrimary, Field, inputCls, Notice, Toggle } from './ui'

interface Form {
  business_name: string
  currency_symbol: string
  timezone: string
  multi_staff: boolean
  auto_confirm: boolean
  slot_interval_min: string
  min_notice_hours: string
  max_advance_days: string
  cancel_limit_hours: string
  reminder_hours_before: string
  max_active_per_client: string
  whatsapp: string
  address: string
  maps_url: string
  latitude: string
  longitude: string
}

function toForm(s: BusinessSettings): Form {
  return {
    business_name: s.business_name,
    currency_symbol: s.currency_symbol,
    timezone: s.timezone,
    multi_staff: s.multi_staff,
    auto_confirm: s.auto_confirm,
    slot_interval_min: String(s.slot_interval_min),
    min_notice_hours: String(s.min_notice_hours),
    max_advance_days: String(s.max_advance_days),
    cancel_limit_hours: String(s.cancel_limit_hours),
    reminder_hours_before: String(s.reminder_hours_before),
    max_active_per_client: String(s.max_active_per_client),
    whatsapp: s.whatsapp ?? '',
    address: s.address ?? '',
    maps_url: s.maps_url ?? '',
    latitude: s.latitude === null ? '' : String(s.latitude),
    longitude: s.longitude === null ? '' : String(s.longitude),
  }
}

function translateAuthError(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('already been registered') || m.includes('already exists')) {
    return 'Este correo ya está registrado en otro usuario.'
  }
  if (m.includes('database error checking email')) {
    return 'Error al verificar el correo en la base de datos. Intenta con otro correo.'
  }
  if (m.includes('invalid email')) {
    return 'El formato del correo no es válido.'
  }
  if (m.includes('at least') && m.includes('character')) {
    return 'La contraseña debe tener al menos 8 caracteres.'
  }
  if (m.includes('same password')) {
    return 'La nueva contraseña debe ser diferente a la actual.'
  }
  return msg
}

function PasswordForm() {
  const { business, basePath } = useBusiness()
  const { email: currentEmail } = useAuth()
  const isSuperAdmin = currentEmail?.toLowerCase() === 'setimohormigon@gmail.com'
  const [newEmail, setNewEmail] = useState(isSuperAdmin ? '' : (currentEmail ?? ''))
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const cleanEmail = newEmail.trim()
    const emailChanged = cleanEmail !== '' && cleanEmail !== currentEmail
    const passChanged = password.length > 0

    if (!emailChanged && !passChanged) {
      return setMessage({ ok: false, text: 'Escribe un correo nuevo o una contraseña nueva.' })
    }
    if (passChanged && password.length < 8) {
      return setMessage({ ok: false, text: 'La contraseña debe tener al menos 8 caracteres.' })
    }

    setBusy(true)
    if (isSuperAdmin && business) {
      const { data, error } = await supabase.rpc('admin_reset_owner_credentials', {
        p_business_id: business.id,
        p_new_password: passChanged ? password : null,
        p_new_email: emailChanged ? cleanEmail : null,
      })
      if (error) {
        setMessage({ ok: false, text: translateAuthError(error.message) })
      } else {
        setMessage({
          ok: true,
          text: `Credenciales del dueño actualizadas (Correo: ${data}). Tu cuenta maestra no fue modificada.`,
        })
        if (passChanged) setPassword('')
      }
      setBusy(false)
      return
    }

    const updates: { email?: string; password?: string } = {}
    if (emailChanged) updates.email = cleanEmail
    if (passChanged) updates.password = password

    const { error } = await supabase.auth.updateUser(updates, {
      emailRedirectTo: `${window.location.origin}${basePath}/admin`,
    })
    if (error) {
      setMessage({ ok: false, text: translateAuthError(error.message) })
    } else {
      setMessage({
        ok: true,
        text: emailChanged
          ? 'Datos actualizados. Revisa tu nuevo correo para confirmar el cambio.'
          : 'Contraseña actualizada.',
      })
      if (passChanged) setPassword('')
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {message && <Notice kind={message.ok ? 'ok' : 'error'}>{message.text}</Notice>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Correo de acceso" hint="Cámbialo por tu correo personal para tomar el control.">
          <input
            className={inputCls}
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            autoComplete="email"
            placeholder="tu-correo@ejemplo.com"
          />
        </Field>
        <Field label="Nueva contraseña" hint="Mínimo 8 caracteres (déjalo vacío si no la cambias).">
          <input
            className={inputCls}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="••••••••"
          />
        </Field>
      </div>
      <button type="submit" disabled={busy} className={btnGhost}>
        {busy ? 'Guardando…' : 'Actualizar correo y contraseña'}
      </button>
    </form>
  )
}

function SuggestionBox() {
  const { business } = useBusiness()
  const { email } = useAuth()
  const [cat, setCat] = useState('Mejora')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  async function send(e: FormEvent) {
    e.preventDefault()
    if (!business || msg.trim().length < 5) {
      return setStatus({ ok: false, text: 'Escribe tu sugerencia con al menos 5 caracteres.' })
    }
    setBusy(true)
    setStatus(null)
    const { error } = await supabase.from('suggestions').insert({
      business_id: business.id,
      user_email: email ?? null,
      category: cat,
      message: msg.trim(),
    })
    if (error) {
      setStatus({ ok: false, text: error.message })
    } else {
      setMsg('')
      setStatus({ ok: true, text: '¡Gracias! Tu sugerencia fue enviada al equipo de SETII.' })
    }
    setBusy(false)
  }

  return (
    <form onSubmit={send} className="space-y-3">
      {status && <Notice kind={status.ok ? 'ok' : 'error'}>{status.text}</Notice>}
      <Field label="Tipo de mensaje">
        <select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="Mejora">💡 Idea o mejora para la app</option>
          <option value="Problema">🛠️ Reportar un problema</option>
          <option value="Consulta">💬 Consulta o soporte</option>
        </select>
      </Field>
      <Field label="Tu sugerencia para SETII">
        <textarea
          className={inputCls}
          rows={3}
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          placeholder="Cuéntanos qué función te gustaría ver o cómo podemos ayudarte..."
          required
        />
      </Field>
      <button type="submit" disabled={busy} className={btnPrimary}>
        {busy ? 'Enviando…' : 'Enviar sugerencia a SETII'}
      </button>
    </form>
  )
}

export default function AdminSettings() {
  const { business, basePath, settings, reload } = useBusiness(); const [logoUrl, setLogoUrl] = useState(business?.logo_url ?? ''); const [uploadingLogo, setUploadingLogo] = useState(false)
  const [form, setForm] = useState<Form | null>(() => (settings ? toForm(settings) : null))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  if (!settings) return <p className="text-muted">Cargando…</p>
  const f = form ?? toForm(settings)
  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setMessage(null)
    setForm({ ...f, [key]: value })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const int = (v: string) => parseInt(v, 10)
    const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')))
    const interval = int(f.slot_interval_min)
    const lat = num(f.latitude)
    const lng = num(f.longitude)
    if (f.business_name.trim().length < 2) return setMessage({ ok: false, text: 'Escribe el nombre del negocio.' })
    if ([f.min_notice_hours, f.max_advance_days, f.cancel_limit_hours, f.reminder_hours_before, f.max_active_per_client].some((v) => !Number.isFinite(int(v)) || int(v) < 0))
      return setMessage({ ok: false, text: 'Revisa los números: deben ser 0 o mayores.' })
    if (int(f.max_advance_days) < 1 || int(f.max_active_per_client) < 1)
      return setMessage({ ok: false, text: 'Los días de anticipación y las citas por cliente deben ser al menos 1.' })
    if ((lat !== null && !Number.isFinite(lat)) || (lng !== null && !Number.isFinite(lng)))
      return setMessage({ ok: false, text: 'La latitud y la longitud deben ser números.' })
    try {
      new Intl.DateTimeFormat('es', { timeZone: f.timezone })
    } catch {
      return setMessage({ ok: false, text: 'La zona horaria no es válida (ejemplo: America/La_Paz).' })
    }
    setBusy(true)
    setMessage(null)
    try {
      await saveSettings({
        business_name: f.business_name.trim(),
        currency_symbol: f.currency_symbol.trim() || 'Bs',
        timezone: f.timezone.trim(),
        multi_staff: f.multi_staff,
        auto_confirm: f.auto_confirm,
        slot_interval_min: interval,
        min_notice_hours: int(f.min_notice_hours),
        max_advance_days: int(f.max_advance_days),
        cancel_limit_hours: int(f.cancel_limit_hours),
        reminder_hours_before: int(f.reminder_hours_before),
        max_active_per_client: int(f.max_active_per_client),
        whatsapp: f.whatsapp.replace(/\D/g, '') || null,
        address: f.address.trim() || null,
        maps_url: f.maps_url.trim() || null,
        latitude: lat,
        longitude: lng,
      })
      if (business) { const { error: bizErr } = await supabase.from('businesses').update({ rubro: (document.getElementById('rubro-sel') as HTMLSelectElement)?.value || business.rubro, logo_url: logoUrl.trim() || null }).eq('id', business.id); if (bizErr) throw bizErr; }; await reload()
      setMessage({ ok: true, text: 'Ajustes guardados.' })
    } catch (err) {
      setMessage({ ok: false, text: adminError(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold">Ajustes</h1>

      <form onSubmit={submit} className="space-y-6">
        {message && <Notice kind={message.ok ? 'ok' : 'error'}>{message.text}</Notice>}

        <section className="space-y-4 rounded-brand border border-line bg-surface p-4"><h2 className="font-bold">Identidad visual y logotipo</h2><Field label="Tipo de negocio (cambia los colores de la app)"><select id="rubro-sel" className={inputCls} defaultValue={business?.rubro ?? 'barberia'}><option value="barberia">Barberia (Negro / Dorado)</option><option value="peluqueria">Peluqueria (Azul / Celeste)</option><option value="salon">Salon de Belleza (Ciruela / Rosa)</option></select></Field><Field label="Logotipo del negocio (512x512)"><div className="flex items-center gap-4">{logoUrl && <img src={logoUrl} alt="Logo" className="h-16 w-16 rounded-full border border-line object-cover" />}<input type="file" accept="image/*" disabled={uploadingLogo} onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setUploadingLogo(true); try { const u = await uploadImage(f, 'logos'); setLogoUrl(u); if (business) { const { error: bErr } = await supabase.from('businesses').update({ logo_url: u }).eq('id', business.id); if (bErr) throw bErr; await reload(); setMessage({ ok: true, text: 'Logotipo actualizado.' }); } } catch (err) { setMessage({ ok: false, text: adminError(err) }); } finally { setUploadingLogo(false); } }} className="text-sm text-muted" />{uploadingLogo && <span className="text-xs text-primary">Subiendo...</span>}</div></Field></section><section className="space-y-4 rounded-brand border border-line bg-surface p-4">
          <h2 className="font-bold">Reservas</h2>
          <Toggle
            checked={f.multi_staff}
            onChange={(v) => set('multi_staff', v)}
            label="Varios profesionales"
            hint="Los clientes pueden elegir con quién reservar."
          />
          <Toggle
            checked={f.auto_confirm}
            onChange={(v) => set('auto_confirm', v)}
            label="Confirmar reservas automáticamente"
            hint="Si lo desactivas, cada reserva queda «pendiente» hasta que la confirmes."
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Intervalo de horarios (min)">
              <select className={inputCls} value={f.slot_interval_min} onChange={(e) => set('slot_interval_min', e.target.value)}>
                {[5, 10, 15, 20, 30, 60].map((n) => (
                  <option key={n} value={n}>
                    {n} minutos
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Anticipación mínima (horas)" hint="Cuánto antes deben reservar.">
              <input className={inputCls} inputMode="numeric" value={f.min_notice_hours} onChange={(e) => set('min_notice_hours', e.target.value)} />
            </Field>
            <Field label="Reservar hasta con (días)" hint="Cuántos días a futuro se puede reservar.">
              <input className={inputCls} inputMode="numeric" value={f.max_advance_days} onChange={(e) => set('max_advance_days', e.target.value)} />
            </Field>
            <Field label="Cancelar hasta (horas antes)" hint="Después de ese límite deben escribirte.">
              <input className={inputCls} inputMode="numeric" value={f.cancel_limit_hours} onChange={(e) => set('cancel_limit_hours', e.target.value)} />
            </Field>
            <Field label="Recordatorio (horas antes)">
              <input className={inputCls} inputMode="numeric" value={f.reminder_hours_before} onChange={(e) => set('reminder_hours_before', e.target.value)} />
            </Field>
            <Field label="Citas activas por cliente" hint="Evita reservas abusivas.">
              <input className={inputCls} inputMode="numeric" value={f.max_active_per_client} onChange={(e) => set('max_active_per_client', e.target.value)} />
            </Field>
          </div>
        </section>

        <section className="space-y-4 rounded-brand border border-line bg-surface p-4">
          <h2 className="font-bold">Negocio y contacto</h2>
          <Field label="Nombre del negocio">
            <input className={inputCls} value={f.business_name} onChange={(e) => set('business_name', e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Símbolo de moneda">
              <input className={inputCls} value={f.currency_symbol} onChange={(e) => set('currency_symbol', e.target.value)} />
            </Field>
            <Field label="Zona horaria">
              <input className={inputCls} value={f.timezone} onChange={(e) => set('timezone', e.target.value)} />
            </Field>
          </div>
          <Field label="WhatsApp" hint="Con código de país, sin + ni espacios. Ejemplo: 59170012345">
            <input className={inputCls} inputMode="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} />
          </Field>
          <Field label="Dirección">
            <input className={inputCls} value={f.address} onChange={(e) => set('address', e.target.value)} />
          </Field>
          <Field label="Enlace de Google Maps (opcional)">
            <input className={inputCls} value={f.maps_url} onChange={(e) => set('maps_url', e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitud" hint="Para mostrar el mapa. En Google Maps: clic derecho en tu local.">
              <input className={inputCls} inputMode="decimal" value={f.latitude} onChange={(e) => set('latitude', e.target.value)} />
            </Field>
            <Field label="Longitud">
              <input className={inputCls} inputMode="decimal" value={f.longitude} onChange={(e) => set('longitude', e.target.value)} />
            </Field>
          </div>
        </section>

        <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
          {busy ? 'Guardando…' : 'Guardar ajustes'}
        </button>
      </form>

      <section className="mt-8 space-y-3 rounded-brand border border-line bg-surface p-4">
        <h2 className="font-bold">Enlaces de tu app</h2>
        <p className="text-sm">
          <span className="text-muted">Clientes: </span>
          <span className="break-all font-semibold">{`${window.location.origin}${basePath}`}</span>
        </p>
        <p className="text-sm">
          <span className="text-muted">Panel: </span>
          <span className="break-all font-semibold">{`${window.location.origin}${basePath}`}/admin</span>
        </p>
      </section>

      <section className="mt-6 rounded-brand border border-line bg-surface p-4"><h2 className="mb-1 font-bold">Buzón de sugerencias</h2><p className="mb-3 text-xs text-muted">Envía ideas o mejoras directamente a los creadores de la plataforma.</p><SuggestionBox /></section><section className="mt-6 rounded-brand border border-line bg-surface p-4">
        <h2 className="mb-3 font-bold">Seguridad</h2>
        <PasswordForm />
      </section>
    </div>
  )
}








