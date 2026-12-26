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
  const businessName = settings.business_name || brand.name

  const lat = Number(latitude)
  const lon = Number(longitude)
  const hasCoords =
    latitude !== null &&
    longitude !== null &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lon) &&
    lat !== 0 &&
    lon !== 0

  const delta = 0.004
  const bbox = `${lon - delta},${lat - delta},${lon + delta},${lat + delta}`
  const mapEmbedUrl = hasCoords
    ? 'https://' +
      'www.openstreetmap.org/export/embed.html?bbox=' +
      encodeURIComponent(bbox) +
      '&layer=mapnik&marker=' +
      lat +
      ',' +
      lon
    : null

  const directionsUrl =
    settings.maps_url ||
    (hasCoords
      ? 'https://' + 'https://google.com' + lat + ',' + lon
      : address
        ? 'https://' + 'https://google.com' + encodeURIComponent(address)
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
          {mapEmbedUrl && (
            <div className="mb-3 overflow-hidden rounded-brand border border-line bg-surface">
              <iframe
                title="Ubicación en el mapa"
                src={mapEmbedUrl}
                className="block h-56 w-full border-0"
              />
            </div>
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
                href={whatsappLink(whatsapp, `Hola ${businessName}, quisiera hacer una consulta.`)}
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
