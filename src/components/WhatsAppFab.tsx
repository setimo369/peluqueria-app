import { useBusiness } from '../context/BusinessContext'
import { whatsappLink } from '../lib/time'
import { brand } from '../brand.config'

export default function WhatsAppFab() {
  const { settings } = useBusiness()
  if (!settings?.whatsapp) return null

  return (
    <a
      href={whatsappLink(settings.whatsapp, `Hola ${brand.name}, quisiera hacer una consulta.`)}
      target="_blank"
      rel="noreferrer"
      aria-label="Escribir por WhatsApp"
      className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 font-semibold text-white shadow-lg"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
      </svg>
      WhatsApp
    </a>
  )
}
