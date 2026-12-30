import { useEffect, useMemo, useRef, useState } from 'react'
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

function slugify(text: string): string {
  return (
    'sec-' +
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  )
}

function CategoryRow({
  category,
  list,
  symbol,
  onPreview,
}: {
  category: string
  list: Service[]
  symbol: string
  onPreview: (s: Service) => void
}) {
  const { basePath } = useBusiness()
  const rowRef = useRef<HTMLUListElement>(null)

  function scrollRow(dir: -1 | 1) {
    const el = rowRef.current
    if (!el) return
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.75, 220), behavior: 'smooth' })
  }

  return (
    <section id={slugify(category)} className="mb-8 scroll-mt-20">
      <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
        <div className="flex items-center gap-2.5">
          <h2 className="text-xl font-bold">{category}</h2>
          <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs text-muted">
            {list.length}
          </span>
        </div>
        {list.length > 2 && (
          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-xs text-muted sm:hidden">Desliza →</span>
            <button
              type="button"
              onClick={() => scrollRow(-1)}
              aria-label={`Anterior en ${category}`}
              className="hidden h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-sm font-bold text-ink hover:border-primary sm:flex"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => scrollRow(1)}
              aria-label={`Siguiente en ${category}`}
              className="hidden h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-sm font-bold text-ink hover:border-primary sm:flex"
            >
              ›
            </button>
          </div>
        )}
      </div>

      <ul
        ref={rowRef}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 scroll-smooth"
      >
        {list.map((s) => (
          <li
            key={s.id}
            className="flex w-[44%] shrink-0 snap-start flex-col overflow-hidden rounded-brand border border-line bg-surface landscape:w-[23%] sm:w-[30%] lg:w-[22%]"
          >
            <div onClick={() => s.photo_url && onPreview(s)} className={s.photo_url ? "cursor-pointer" : undefined}><Photo url={s.photo_url} name={s.name} className="aspect-square w-full object-top" /></div>
            <div className="flex flex-1 flex-col justify-between p-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold leading-snug">{s.name}</p>
                  <p className="whitespace-nowrap text-sm font-semibold text-primary">
                    {formatMoney(s.price, symbol, brand.locale)}
                  </p>
                </div>
                {s.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{s.description}</p>
                )}
                <p className="mt-1 text-xs text-muted">{s.duration_min} min</p>
              </div>
              <Link
                to={`${basePath}/reservar?servicio=${s.id}`}
                className="mt-3 block rounded-brand bg-primary px-3 py-1.5 text-center text-xs font-semibold text-primary-ink"
              >
                Reservar
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Home() {
  const { business, basePath, settings, services, staff, staffServices, loading, error } = useBusiness()
  const symbol = settings?.currency_symbol ?? 'Bs'
  const businessName = settings?.business_name || ''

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

  const [preview, setPreview] = useState<Service | null>(null)
  const hasTeam = Boolean(settings?.multi_staff && staff.length > 0)
  const hasLocation = Boolean(
    settings && (settings.address || (settings.latitude !== null && settings.longitude !== null)),
  )

  const navItems = useMemo(() => {
    const items = groups.map(([cat]) => ({ id: slugify(cat), label: cat }))
    if (hasTeam) items.push({ id: 'sec-equipo', label: 'Equipo' })
    if (hasLocation) items.push({ id: 'sec-ubicacion', label: 'Ubicación' })
    return items
  }, [groups, hasTeam, hasLocation])

  const [activeId, setActiveId] = useState<string>('')

  useEffect(() => {
    if (navItems.length === 0) return
    if (!activeId) setActiveId(navItems[0].id)

    function onScroll() {
      const offset = 130
      let current = navItems[0].id
      for (const item of navItems) {
        const el = document.getElementById(item.id)
        if (el && el.getBoundingClientRect().top <= offset) {
          current = item.id
        }
      }
      setActiveId(current)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [navItems, activeId])

  function jumpTo(id: string) {
    setActiveId(id)
    const el = document.getElementById(id)
    if (!el) return
    const y = el.getBoundingClientRect().top + window.scrollY - 68
    window.scrollTo({ top: y, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen pb-24">
      {loading && !settings ? <p className="py-20 text-center text-muted">Cargando…</p> : <><header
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
        <div className="mx-auto max-w-5xl ">
          <div className="mx-auto mt-2 flex w-fit flex-row items-center justify-center gap-2.5 text-center sm:gap-4">
            {(business?.logo_url || (business?.id === '00000000-0000-0000-0000-000000000001' ? brand.logoUrl : null)) && (
              <img
                src={business?.logo_url || (business?.id === '00000000-0000-0000-0000-000000000001' ? brand.logoUrl : undefined) || undefined}
                alt={businessName}
                className="h-16 w-16 sm:h-24 sm:w-24 shrink-0 rounded-full border-2 border-primary/40 object-cover shadow-md landscape:h-20 landscape:w-20"
              />
            )}
            <div>
              <h1 className="font-[Arial,sans-serif] text-3xl font-extrabold tracking-wide text-primary drop-shadow-sm sm:text-4xl">{businessName}</h1>
              <p className="mt-1 text-sm text-muted sm:text-base">{(business?.rubro === 'salon' ? 'Belleza, cuidado y estilo personalizado' : business?.rubro === 'peluqueria' ? 'Cortes, color y estilo a tu medida' : brand.tagline)}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-row items-center justify-center gap-2">
            <Link
              to={`${basePath}/reservar`}
              className="rounded-brand bg-primary px-3 py-1 text-xs font-semibold text-primary-ink"
            >
              Reservar cita
            </Link>
            <InstallButton compact />
          </div>
        </div>
      </header>

      {navItems.length > 0 && (
        <nav
          aria-label="Secciones del catálogo"
          className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur"
        >
          <div className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 py-2.5 sm:justify-center">
            {navItems.map((item) => {
              const isActive = activeId === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpTo(item.id)}
                  className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'border-primary bg-primary text-primary-ink'
                      : 'border-line bg-surface text-ink hover:border-primary/60'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </nav>
      )}

      <main className="mx-auto max-w-5xl px-4 py-6">
        {loading && <p className="text-center text-muted">Cargando…</p>}
        {error && <p className="text-center text-red-500">{error}</p>}

        <MyAppointments />

        {(business?.rubro === 'salon' ? 'Reserva tu cita en segundos y disfruta una atención personalizada sin esperas.' : business?.rubro === 'peluqueria' ? 'Cuidamos tu imagen con profesionales expertos. Agenda tu turno sin esperas.' : brand.about) && <p className="mb-8 text-center text-muted">{(business?.rubro === 'salon' ? 'Reserva tu cita en segundos y disfruta una atención personalizada sin esperas.' : business?.rubro === 'peluqueria' ? 'Cuidamos tu imagen con profesionales expertos. Agenda tu turno sin esperas.' : brand.about)}</p>}

        {groups.map(([category, list]) => (
          <CategoryRow key={category} category={category} list={list} symbol={symbol} onPreview={setPreview} />
        ))}

        {hasTeam && (
          <section id="sec-equipo" className="mb-10 scroll-mt-20">
            <div className="mb-4 border-b border-line pb-2">
              <h2 className="text-xl font-bold">Nuestro equipo</h2>
            </div>
            <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 scroll-smooth">
              {staff.map((m) => {
                const offered = servicesByStaff.get(m.id) ?? []
                return (
                  <li
                    key={m.id}
                    className="flex w-[44%] shrink-0 snap-start flex-col items-center rounded-brand border border-line bg-surface p-4 text-center landscape:w-[23%] sm:w-[30%] lg:w-[24%]"
                  >
                    <Photo url={m.photo_url} name={m.name} className="h-20 w-20 rounded-full" />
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

        <div id="sec-ubicacion" className="scroll-mt-20">
          <ContactSection />
        </div>

        <footer className="mt-12 text-center"><p className="text-xs text-muted">Powered by <span className="font-semibold text-primary">SETII</span></p></footer>
      </main>

      <WhatsAppFab />
      {preview && preview.photo_url && (
        <div
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-brand border border-line bg-surface shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setPreview(null)}
              aria-label="Cerrar vista previa"
              className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-lg font-bold text-white hover:bg-black"
            >
              ×
            </button>
            <img src={preview.photo_url} alt={preview.name} className="max-h-[70vh] w-full object-contain bg-black" />
            <div className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-bold text-ink">{preview.name}</p>
                <p className="text-xs text-muted">{preview.duration_min} min · {formatMoney(preview.price, symbol, brand.locale)}</p>
              </div>
              <Link
                to={`${basePath}/reservar?servicio=${preview.id}`}
                className="rounded-brand bg-primary px-4 py-2 text-xs font-semibold text-primary-ink"
              >
                Reservar
              </Link>
            </div>
          </div>
        </div>
      )}</>}
    </div>
  )
}








