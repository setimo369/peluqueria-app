import { useMemo } from 'react'
import { brand } from '../brand.config'
import { useBusiness } from '../context/BusinessContext'
import { buildSchedule, WEEKDAY_NAMES } from '../lib/schedule'
import { whatsappLink } from '../lib/time'

export default function ContactSection() {
  const { settings, hours } = useBusiness()
  const schedule = useMemo(() => buildSchedule(hours), [hours])
  if (!settings) return null

  const { latitude, longitude, address, whatsapp } = settings
  const hasCoords = latitude !== null && longitude !== null
  const directionsUrl =
    settings.maps_url ||
    (hasCoords
      ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
      : address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
        : null)

  const socials = Object.entries(brand.social).filter(([, url]) => url)

  return (
    <section className="mt-12 space-y-8">
      <div>
        <h2 className="mb-3 text-xl font-bold">Horario de atención</h2>
        <ul className="divide-y divide-line rounded-brand border border-line bg-surface">
          {schedule.map((d) => (
            <li key={d.weekday} className="flex justify-between px-4 py-2 text-sm">
              <span className="font-semibold">{WEEKDAY_NAMES[d.weekday]}</span>
              <span className="text-muted">
                {d.ranges.length ? d.ranges.map(([s, e]) => `${s} – ${e}`).join('  ·  ') : 'Cerrado'}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {(address || hasCoords) && (
        <div>
          <h2 className="mb-3 text-xl font-bold">Dónde estamos</h2>
          {address && <p className="mb-3 text-muted">{address}</p>}
          {hasCoords && (
            <iframe
              title="Ubicación en el mapa"
              loading="lazy"
              src={`https://maps.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`}
              className="mb-3 h-56 w-full rounded-brand border border-line"
            />
          )}
          {directionsUrl && (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-block rounded-brand border border-primary px-4 py-2 font-semibold text-primary"
            >
              Cómo llegar
            </a>
          )}
        </div>
      )}

      {(whatsapp || socials.length > 0) && (
        <div>
          <h2 className="mb-3 text-xl font-bold">Contacto</h2>
          <div className="flex flex-wrap gap-3">
            {whatsapp && (
              <a
                href={whatsappLink(whatsapp, `Hola ${brand.name}, quisiera hacer una consulta.`)}
                target="_blank"
                rel="noreferrer"
                className="rounded-brand bg-[#25D366] px-4 py-2 font-semibold text-white"
              >
                Escribir por WhatsApp
              </a>
            )}
            {socials.map(([name, url]) => (
              <a
                key={name}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="rounded-brand border border-line px-4 py-2 capitalize"
              >
                {name}
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
