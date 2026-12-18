import { useMemo } from 'react'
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
  const { settings, services, staff, loading, error } = useBusiness()
  const symbol = settings?.currency_symbol ?? 'Bs'

  const groups = useMemo(() => {
    const map = new Map<string, Service[]>()
    for (const s of services) {
      const key = s.category || 'Servicios'
      map.set(key, [...(map.get(key) ?? []), s])
    }
    return [...map.entries()]
  }, [services])

  const shareText = encodeURIComponent(
    `¡Reserva tu próximo corte en ${brand.name} desde nuestra app! 💈\nEntra aquí y toca "Instalar app": https://vercel.app`
  )

  return (
    <div className="min-h-screen pb-24">
      <header
        className="relative px-4 py-14 text-center"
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
        {brand.logoUrl ? (
          <img src={brand.logoUrl} alt={brand.name} className="mx-auto h-20" />
        ) : (
          <h1 className="text-4xl font-bold text-primary">{brand.name}</h1>
        )}
        <p className="mt-2 text-muted">{brand.tagline}</p>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to="/reservar"
            className="rounded-brand bg-primary px-6 py-3 font-semibold text-primary-ink"
          >
            Reservar cita
          </Link>
          <InstallButton />
          <a
            href={`https://wa.me{shareText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-brand border border-line bg-surface px-6 py-3 font-semibold text-primary transition hover:border-primary"
          >
            Compartir app
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        {loading && <p className="text-center text-muted">Cargando…</p>}
        {error && <p className="text-center text-red-500">{error}</p>}

        <MyAppointments />

        {brand.about && <p className="mb-10 text-center text-muted">{brand.about}</p>}

        {groups.map(([category, list]) => (
          <section key={category} className="mb-10">
            <h2 className="mb-4 text-xl font-bold">{category}</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {list.map((s) => (
                <li
                  key={s.id}
                  className="overflow-hidden rounded-brand border border-line bg-surface"
                >
                  <Photo url={s.photo_url} name={s.name} className="h-40 w-full" />
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-semibold">{s.name}</p>
                      <p className="whitespace-nowrap font-semibold text-primary">
                        {formatMoney(s.price, symbol, brand.locale)}
                      </p>
                    </div>
                    {s.description && <p className="mt-1 text-sm text-muted">{s.description}</p>}
                    <p className="mt-1 text-sm text-muted">{s.duration_min} min</p>
                    <Link
                      to={`/reservar?servicio=${s.id}`}
                      className="mt-3 inline-block rounded-brand bg-primary px-4 py-2 text-sm font-semibold text-primary-ink"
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
            <h2 className="mb-4 text-xl font-bold">Nuestro equipo</h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {staff.map((m) => (
                <li key={m.id} className="text-center">
                  <Photo url={m.photo_url} name={m.name} className="mx-auto h-28 w-28 rounded-full" />
                  <p className="mt-2 font-semibold">{m.name}</p>
                  {m.bio && <p className="text-sm text-muted">{m.bio}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <ContactSection />
      </main>

      <WhatsAppFab />
    </div>
  )
}