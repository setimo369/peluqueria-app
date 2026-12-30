import InstallButton from '../components/InstallButton'
import { btnPrimary, Field, inputCls, Notice } from './ui'
import { supabase } from '../lib/supabase'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { BusinessRubro } from '../lib/types'
import {
  adminError,
  createTenantBusiness,
  listAllTenants,
  toggleTenantActive,
  updateTenantPlan,
  type BusinessPlan,
  type TenantOverview,
} from './adminApi'
import { useAuth } from './AuthContext'

const RUBRO_LABELS: Record<BusinessRubro, string> = {
  barberia: '💈 Barbería',
  peluqueria: '✂️ Peluquería',
  salon: '💅 Salón de Belleza',
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export default function SuperAdmin() {
  const { state, email, signIn, signOut } = useAuth(); const [le, setLe] = useState(''); const [lp, setLp] = useState(''); const [lerr, setLerr] = useState<string | null>(null); const [linfo, setLinfo] = useState<string | null>(null); const [lbusy, setLbusy] = useState(false)
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    if (state === 'loading') {
      setAllowed(null)
      return
    }
    if (state === 'out') {
      setAllowed(false)
      return
    }
    setAllowed(null)
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        setAllowed(false)
        return
      }
      const { data: r } = await supabase
        .from('admin_users')
        .select('is_super_admin')
        .eq('user_id', data.user.id)
        .maybeSingle()
      setAllowed(Boolean(r?.is_super_admin))
    })
  }, [state])
  interface SuggestionItem { id: string; category: string; message: string; user_email: string | null; resolved: boolean; created_at: string; businesses: { slug: string } | { slug: string }[] | null }
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [tenants, setTenants] = useState<TenantOverview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  const [businessName, setBusinessName] = useState('')
  const [slug, setSlug] = useState('')
  const [rubro, setRubro] = useState<BusinessRubro>('barberia')
  const [plan, setPlan] = useState<BusinessPlan>('mensual')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [creating, setCreating] = useState(false)
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const { data: sugs } = await supabase.from('suggestions').select('id, category, message, user_email, resolved, created_at, businesses(slug)').order('created_at', { ascending: false }); setSuggestions((sugs as unknown as SuggestionItem[]) ?? []);
      setTenants(await listAllTenants())
    } catch (e) {
      setError(adminError(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function handleNameChange(val: string) {
    setBusinessName(val)
    setSlug(slugify(val))
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!businessName.trim() || !slug.trim()) return
    setCreating(true)
    setError(null)
    setOk(null)
    try {
      await createTenantBusiness({
        slug,
        businessName,
        rubro,
        plan,
        ownerEmail: ownerEmail.trim() || undefined,
      })
      setOk(`¡Negocio "${businessName}" creado! Enlace: ${window.location.origin}/${slug}`)
      setBusinessName('')
      setSlug('')
      setOwnerEmail('')
      await load()
    } catch (e) {
      setError(adminError(e))
    } finally {
      setCreating(false)
    }
  }

  async function handleDelete(t: TenantOverview) { if (t.id === '00000000-0000-0000-0000-000000000001') return setError('No puedes eliminar el negocio maestro.'); if (!window.confirm(`¿Eliminar definitivamente "${t.slug}" y todos sus datos?`)) return; try { const { error: dErr } = await supabase.from('businesses').delete().eq('id', t.id); if (dErr) throw dErr; await load(); } catch (e) { setError(adminError(e)); } } async function handleResetCredentials(t: TenantOverview) { setError(null); setOk(null); const newPass = window.prompt(`Nueva contrasena para "${t.slug}" (minimo 8 caracteres, o vacio para no cambiarla):`); if (newPass === null) return; const newMail = window.prompt(`Nuevo correo para "${t.slug}" (opcional, vacio para mantener el actual):`); if (newMail === null) return; if (!newPass.trim() && !newMail.trim()) return; try { const { data, error: rpcErr } = await supabase.rpc('admin_reset_owner_credentials', { p_business_id: t.id, p_new_password: newPass.trim() || null, p_new_email: newMail.trim() || null }); if (rpcErr) { setError(rpcErr.message); return; } setOk(`Credenciales actualizadas para "${t.slug}" (Correo: ${data}).`); } catch (e) { setError(adminError(e)); } } async function handleToggle(t: TenantOverview) {
    try {
      await toggleTenantActive(t.id, !t.active)
      await load()
    } catch (e) {
      setError(adminError(e))
    }
  }

  function copyLink(s: string) {
    void navigator.clipboard.writeText(`${window.location.origin}/${s}`)
    setCopiedSlug(s)
    setTimeout(() => setCopiedSlug(null), 2000)
  }

  if (allowed === null) return <p className="p-10 text-center text-muted">Cargando SETII…</p>; if (!allowed) return (<main className="mx-auto max-w-sm px-4 py-16"><p className="mb-1 text-center text-3xl font-extrabold uppercase tracking-widest text-primary">SETII</p><h1 className="mb-1 text-center text-3xl font-bold text-ink">Panel de Producción</h1><p className="mb-8 text-center text-sm text-muted">Acceso exclusivo del administrador maestro</p>{state === 'admin' ? <div className="space-y-3"><Notice kind="error">La sesión actual ({email}) pertenece a un negocio cliente.</Notice><button type="button" onClick={() => void signOut()} className="w-full rounded-brand border border-line py-2 text-sm text-ink">Cerrar sesión y entrar como SuperAdmin</button></div> : <form onSubmit={async (e) => { e.preventDefault(); setLbusy(true); setLerr(null); const er = await signIn(le.trim(), lp); if (er) setLerr(er); setLbusy(false); }} className="space-y-4">{lerr && <Notice kind="error">{lerr}</Notice>}{linfo && <Notice kind="ok">{linfo}</Notice>}<Field label="Correo maestro"><input className={inputCls} type="email" value={le} onChange={(e) => setLe(e.target.value)} required /></Field><Field label="Contraseña"><input className={inputCls} type="password" value={lp} onChange={(e) => setLp(e.target.value)} required /></Field><button type="submit" disabled={lbusy} className={`${btnPrimary} w-full py-3`}>{lbusy ? 'Entrando…' : 'Entrar al Panel SETII'}</button><button type="button" disabled={lbusy} onClick={async () => { const c = le.trim(); if (!c) return setLerr('Escribe tu correo maestro arriba primero.'); setLbusy(true); setLerr(null); setLinfo(null); const { error: re } = await supabase.auth.resetPasswordForEmail(c, { redirectTo: window.location.origin }); if (re) setLerr(re.message); else setLinfo('Te enviamos un enlace a tu correo para restablecer la contraseña maestra.'); setLbusy(false); }} className="w-full text-center text-xs text-muted underline hover:text-primary">¿Olvidaste tu contraseña?</button></form>}
        <div>
          <h2 className="mb-3 text-lg font-bold">
            Buzón de sugerencias ({suggestions.filter((s) => !s.resolved).length} nuevas)
          </h2>
          {suggestions.length === 0 ? (
            <p className="rounded-brand border border-line bg-surface p-4 text-sm text-muted">
              Aún no hay sugerencias enviadas por los administradores.
            </p>
          ) : (
            <div className="space-y-2.5">
              {suggestions.map((s) => {
                const b = Array.isArray(s.businesses) ? s.businesses[0] : s.businesses
                return (
                  <div
                    key={s.id}
                    className={`rounded-brand border p-4 ${
                      s.resolved ? 'border-line bg-surface/50 opacity-70' : 'border-primary/40 bg-surface'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-primary/15 px-2 py-0.5 font-semibold text-primary">
                          {s.category}
                        </span>
                        <span className="font-bold text-ink">/{b?.slug ?? 'negocio'}</span>
                        {s.user_email && <span className="text-muted">({s.user_email})</span>}
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await supabase
                              .from('suggestions')
                              .update({ resolved: !s.resolved })
                              .eq('id', s.id)
                            await load()
                          }}
                          className="font-semibold text-primary underline"
                        >
                          {s.resolved ? 'Reabrir' : 'Marcar atendida'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await supabase.from('suggestions').delete().eq('id', s.id)
                            await load()
                          }}
                          className="text-red-400 underline"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-ink">{s.message}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div></main>); return (<div className="min-h-screen bg-bg text-ink">
      <header className="border-b border-line bg-surface px-4 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="SETII" className="h-28 w-28 rounded-brand border border-line object-cover" />
            <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              SETII · Panel Maestro Multi-Negocio
            </span>
            <h1 className="text-xl font-bold">Fábrica de Clientes (Barbería · Peluquería · Salón)</h1>
          </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm"><InstallButton compact label="Instalar SETII" appName="SETII Maestro" /><button type="button" onClick={async () => { const p = window.prompt('Nueva contraseña maestra (mínimo 8 caracteres):'); if (!p || p.trim().length < 8) return; const { error: pe } = await supabase.auth.updateUser({ password: p.trim() }); if (pe) setError(pe.message); else setOk('Contraseña maestra actualizada.'); }} className="rounded-brand border border-line px-3 py-1 text-xs font-semibold text-ink hover:border-primary">Mi clave</button><span className="hidden text-muted sm:inline">{email}</span><button type="button" onClick={() => void signOut()} className="text-muted underline">Salir</button></div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        {error && (
          <p className="rounded-brand border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </p>
        )}
        {ok && (
          <p className="rounded-brand border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-400">
            {ok}
          </p>
        )}

        {/* Tablero Modular SETII (Opción B) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Ecosistema SETII · Bloque 1 (Listos para monetizar)</h2>
            <Link
              to="/"
              target="_blank"
              className="rounded-brand border border-line bg-surface px-3 py-1 text-xs font-semibold text-primary hover:border-primary"
            >
              Ver Vitrina Pública ↗
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-brand border border-primary/40 bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-primary">Barberías & Salones</span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                  Activo
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold">{tenants.length}</p>
              <p className="text-xs text-muted">negocios en producción</p>
            </div>

            <div className="rounded-brand border border-line bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-ink">FlotaIA Enterprise</span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                  Listo
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-muted">Control de flotas y rutas</p>
              <p className="mt-1 text-xs text-muted">Camiones, autos y cooperativas</p>
            </div>

            <div className="rounded-brand border border-line bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-ink">El Casero</span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                  Listo
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-muted">Calculadora inteligente</p>
              <p className="mt-1 text-xs text-muted">Ganancias y costos para comerciantes</p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">
              Bloque 2 · En expansión
            </h3>
            <div className="grid gap-2 sm:grid-cols-4">
              {['KITY Limpieza', 'ConcretApp', 'Séptimo Vía IA', 'Área Audiovisual'].map((item) => (
                <div
                  key={item}
                  className="flex items-center justify-between rounded-brand border border-line bg-surface/60 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-ink">{item}</span>
                  <span className="text-[11px] text-muted">Próximo</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Formulario para crear un negocio nuevo en 10 segundos */}
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-brand border border-line bg-surface p-5"
        >
          <h2 className="text-lg font-bold">Crear nuevo negocio</h2>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted">Tipo de negocio (Rubro) *</span>
              <select
                value={rubro}
                onChange={(e) => setRubro(e.target.value as BusinessRubro)}
                className="w-full rounded-brand border border-line bg-bg px-3 py-2 text-ink"
              >
                <option value="barberia">💈 Barbería (Negro / Dorado)</option>
                <option value="peluqueria">✂️ Peluquería (Azul / Celeste)</option>
                <option value="salon">💅 Salón de Belleza (Ciruela / Rosa)</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted">Nombre del negocio *</span>
              <input
                value={businessName}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Ej: Salón Glamour"
                required
                className="w-full rounded-brand border border-line bg-bg px-3 py-2 text-ink"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted">Enlace URL (slug) *</span>
              <input
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="ej: salon-glamour"
                required
                className="w-full rounded-brand border border-line bg-bg px-3 py-2 text-ink"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3"><label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Plan de uso *</span><select value={plan} onChange={(e) => setPlan(e.target.value as BusinessPlan)} className="w-full rounded-brand border border-line bg-bg px-3 py-2 text-ink"><option value="mensual">Mensual</option><option value="semestral">Semestral</option><option value="anual">Anual</option></select></label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted">
                Correo del dueño (creado previamente en Supabase Auth)
              </span>
              <input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="dueno@ejemplo.com"
                className="w-full rounded-brand border border-line bg-bg px-3 py-2 text-ink"
              />
            </label>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-brand bg-primary px-5 py-2 font-semibold text-primary-ink disabled:opacity-50"
              >
                {creating ? 'Creando negocio…' : '+ Crear negocio ahora'}
              </button>
            </div>
          </div>
        </form>

        {/* Listado de todos los negocios activos */}
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Negocios registrados ({tenants.length})</h2><div className="flex flex-wrap gap-2 text-xs font-semibold"><button type="button" onClick={() => { const rows = [["Negocio","Rubro","Enlace","Plan","Fecha de creacion","Estado"], ...tenants.map((t) => { const n = Array.isArray(t.business_settings) ? t.business_settings[0]?.business_name : t.business_settings?.business_name; const f = t.created_at ? new Date(t.created_at).toLocaleDateString("es-BO") : ""; return [n || t.slug, t.rubro, `${window.location.origin}/${t.slug}`, t.plan || "mensual", f, t.active ? "Activo" : "Pausado"]; })]; const csv = "\uFEFF" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, "\"\"")}"`).join(",")).join("\n"); const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `setii-negocios-${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url); }} className="rounded-brand border border-line bg-surface px-3 py-1.5 text-ink hover:border-primary">Descargar Excel</button><a href={`https://wa.me/?text=${encodeURIComponent("SETII - Negocios registrados (" + tenants.length + "):\n" + tenants.map((t) => { const n = Array.isArray(t.business_settings) ? t.business_settings[0]?.business_name : t.business_settings?.business_name; const f = t.created_at ? new Date(t.created_at).toLocaleDateString("es-BO") : ""; return "• " + (n || t.slug) + " (/" + t.slug + ") | Plan: " + (t.plan || "mensual").toUpperCase() + " | " + f + " | " + (t.active ? "Activo" : "Pausado"); }).join("\n"))}`} target="_blank" rel="noopener noreferrer" className="rounded-brand bg-emerald-600 px-3 py-1.5 text-white hover:bg-emerald-500">Enviar por WhatsApp</a></div></div>
          {loading ? (
            <p className="text-muted">Cargando negocios…</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {tenants.map((t) => {
                const name = Array.isArray(t.business_settings)
                  ? t.business_settings[0]?.business_name
                  : t.business_settings?.business_name
                return (
                  <div
                    key={t.id}
                    className="flex flex-col justify-between rounded-brand border border-line bg-surface p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-primary">
                          {RUBRO_LABELS[t.rubro]}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            t.active
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-red-500/20 text-red-400'
                          }`}
                        >
                          {t.active ? 'Activo' : 'Pausado'}
                        </span>
                      </div>
                      <h3 className="mt-1 text-lg font-bold">{name || t.slug}</h3>
                      <p className="text-xs text-muted">/{t.slug}</p><div className="mt-2 flex flex-wrap items-center gap-2 text-xs"><span className="rounded-brand border border-line bg-bg px-2 py-0.5 text-muted">Creado: {t.created_at ? new Date(t.created_at).toLocaleDateString("es-BO") : "—"}</span><select aria-label={`Plan de ${name || t.slug}`} value={t.plan || "mensual"} onChange={async (e) => { await updateTenantPlan(t.id, e.target.value as BusinessPlan); await load(); }} className="rounded-brand border border-line bg-bg px-2 py-0.5 font-semibold text-primary"><option value="mensual">Plan: Mensual</option><option value="semestral">Plan: Semestral</option><option value="anual">Plan: Anual</option></select></div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                      <Link
                        to={`/${t.slug}`}
                        className="rounded-brand bg-primary px-3 py-1.5 text-primary-ink"
                      >
                        Abrir web
                      </Link>
                      <Link
                        to={`/${t.slug}/admin`}
                        className="rounded-brand border border-primary px-3 py-1.5 text-primary"
                      >
                        Panel Admin
                      </Link>
                      {t.id !== '00000000-0000-0000-0000-000000000001' && <button type="button" onClick={() => void handleResetCredentials(t)} className="rounded-brand border border-line px-3 py-1.5 text-ink">Clave</button>}<button
                        type="button"
                        onClick={() => copyLink(t.slug)}
                        className="rounded-brand border border-line px-3 py-1.5 text-ink"
                      >
                        {copiedSlug === t.slug ? '¡Copiado!' : 'Copiar link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggle(t)}
                        className="ml-auto text-muted underline"
                      >
                        {t.active ? 'Pausar' : 'Activar'}
                      </button>{t.id !== '00000000-0000-0000-0000-000000000001' && <button type="button" onClick={() => void handleDelete(t)} className="text-red-400 underline">Eliminar</button>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
        <div>
          <h2 className="mb-3 text-lg font-bold">
            Buzón de sugerencias ({suggestions.filter((s) => !s.resolved).length} nuevas)
          </h2>
          {suggestions.length === 0 ? (
            <p className="rounded-brand border border-line bg-surface p-4 text-sm text-muted">
              Aún no hay sugerencias enviadas por los administradores.
            </p>
          ) : (
            <div className="space-y-2.5">
              {suggestions.map((s) => {
                const b = Array.isArray(s.businesses) ? s.businesses[0] : s.businesses
                return (
                  <div
                    key={s.id}
                    className={`rounded-brand border p-4 ${
                      s.resolved ? 'border-line bg-surface/50 opacity-70' : 'border-primary/40 bg-surface'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-primary/15 px-2 py-0.5 font-semibold text-primary">
                          {s.category}
                        </span>
                        <span className="font-bold text-ink">/{b?.slug ?? 'negocio'}</span>
                        {s.user_email && <span className="text-muted">({s.user_email})</span>}
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await supabase
                              .from('suggestions')
                              .update({ resolved: !s.resolved })
                              .eq('id', s.id)
                            await load()
                          }}
                          className="font-semibold text-primary underline"
                        >
                          {s.resolved ? 'Reabrir' : 'Marcar atendida'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await supabase.from('suggestions').delete().eq('id', s.id)
                            await load()
                          }}
                          className="text-red-400 underline"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-ink">{s.message}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}









