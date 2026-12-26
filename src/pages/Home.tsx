import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { brand } from '../brand.config'
import ContactSection from '../components/ContactSection'
import InstallButton from '../components/InstallButton'
import MyAppointments from '../components/MyAppointments'
import WhatsAppFab from '../components/WhatsAppFab'
import { useBusiness } from '../context/BusinessContext'
import { formatMoney } from '../lib/time'
import type { Service } from '../lib/types'

function Photo({ url, name, className }: { url: string | null; name: string; className: string }) {
  if (url) {
    return <img src={url} alt={name} loading="lazy" className={`${className} object-cover`} />
  }
  return (
    <div
      className={`${className} flex items-center justify-center bg-primary/10 font-display text-4xl text-primary`}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  )
}

export default function Home() {
  const { settings, services, staff, staffServices, loading, error } = useBusiness()
  const symbol = settings?.currency_symbol ?? 'Bs'
  const businessName = settings?.business_name || brand.name

  useEffect(() => {
    document.title = businessName
  }, [businessName])

  const groups = useMemo(() => {
    const map = new Map<string, Service[]>()
    for (const s of services) {
      const key = s.category || 'Servicios'
      map.set(key, [...(map.get(key) ?? []), s])
    }
    return [...map.entries()]
  }, [services])

  const servicesByStaff = useMemo(() => {
    const serviceMap = new Map(services.map((s) => [s.id, s.name]))
    const map = new Map<string, string[]>()
    for (const link of staffServices) {
      const sName = serviceMap.get(link.service_id)
      if (!sName) continue
      map.set(link.staff_id, [...(map.get(link.staff_id) ?? []), sName])
    }
    return map
  }, [services, staffServices])

  return (
    <div className="min-h-screen pb-24">
      <header
        className="relative px-4 py-10 landscape:py-6 text-center"
        style={
          brand.heroImageUrl
            ? {
                backgroundImage: `linear-gradient(rgb(0 0 0 / 0.6), rgb(0 0 0 / 0.6)), url(${brand.heroImageUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : undefined
        }
      >
                <div className="mx-auto max-w-5xl landscape:flex landscape:items-center landscape:justify-between landscape:text-left">
          <div className="flex flex-col items-center gap-3 landscape:flex-row landscape:gap-4 sm:flex-row sm:gap-4">
            {brand.logoUrl && (
              <img
                src={brand.logoUrl}
                alt={businessName}
                className="h-24 w-24 shrink-0 rounded-full border-2 border-primary/40 object-cover shadow-md landscape:h-20 landscape:w-20"
              />
            )}
            <div>
              <h1 className="text-3xl font-bold text-primary sm:text-4xl">{businessName}</h1>
              <p className="mt-1 text-sm text-muted sm:text-base">{brand.tagline}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row landscape:mt-0">
            <Link
              to="/reservar"
              className="rounded-brand bg-primary px-6 py-2.5 font-semibold text-primary-ink"
            >
              Reservar cita
            </Link>
            <InstallButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {loading && <p className="text-center text-muted">Cargando…</p>}
        {error && <p className="text-center text-red-500">{error}</p>}

        <MyAppointments />

        {brand.about && <p className="mb-8 text-center text-muted">{brand.about}</p>}

        {groups.map(([category, list]) => (
          <section key={category} className="mb-10">
            <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
              <h2 className="text-xl font-bold">{category}</h2>
              <span className="text-xs text-muted">{list.length} opciones</span>
            </div>
            <ul className="grid grid-cols-2 gap-3 landscape:grid-cols-4 sm:grid-cols-3 lg:grid-cols-5">
              {list.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-col overflow-hidden rounded-brand border border-line bg-surface"
                >
                  <Photo url={s.photo_url} name={s.name} className="aspect-square w-full object-top" />
                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold leading-snug">{s.name}</p>
                        <p className="whitespace-nowrap font-semibold text-primary">
                          {formatMoney(s.price, symbol, brand.locale)}
                        </p>
                      </div>
                      {s.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted">{s.description}</p>
                      )}
                      <p className="mt-1 text-xs text-muted">{s.duration_min} min</p>
                    </div>
                    <Link
                      to={`/reservar?servicio=${s.id}`}
                      className="mt-3 block rounded-brand bg-primary px-3 py-2 text-center text-sm font-semibold text-primary-ink"
                    >
                      Reservar
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {settings?.multi_staff && staff.length > 0 && (
          <section className="mb-10">
            <div className="mb-4 border-b border-line pb-2">
              <h2 className="text-xl font-bold">Nuestro equipo</h2>
            </div>
            <ul className="grid grid-cols-1 gap-4 landscape:grid-cols-3 sm:grid-cols-2 lg:grid-cols-3">
              {staff.map((m) => {
                const offered = servicesByStaff.get(m.id) ?? []
                return (
                  <li
                    key={m.id}
                    className="flex flex-col items-center rounded-brand border border-line bg-surface p-4 text-center"
                  >
                    <Photo url={m.photo_url} name={m.name} className="h-24 w-24 rounded-full" />
                    <p className="mt-2 font-semibold">{m.name}</p>
                    {m.bio && <p className="mt-0.5 text-xs text-muted">{m.bio}</p>}
                    {offered.length > 0 && (
                      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                        {offered.map((srv) => (
                          <span
                            key={srv}
                            className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary"
                          >
                            {srv}
                          </span>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <ContactSection />

        <footer className="mt-12 text-center">
          <Link to="/admin" className="text-xs text-muted underline">
            Acceso administrador
          </Link>
        </footer>
      </main>

      <WhatsAppFab />
    </div>
  )
}
