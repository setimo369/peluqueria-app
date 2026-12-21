import { useState } from 'react'
import { brand } from '../brand.config'
import { useInstall, type Platform } from '../lib/pwa'

const STEPS: Record<Platform, string[]> = {
  ios: [
    'Abre esta página en Safari.',
    'Toca el botón Compartir (el cuadro con una flecha hacia arriba).',
    'Elige «Agregar a pantalla de inicio».',
    'Confirma con «Agregar». Verás el ícono junto a tus demás apps.',
  ],
  android: [
    'Toca el menú ⋮ de tu navegador (arriba a la derecha).',
    'Elige «Instalar aplicación» o «Agregar a la pantalla principal».',
    'Confirma con «Instalar». Verás el ícono junto a tus demás apps.',
  ],
  desktop: [
    'En Chrome o Edge, busca el ícono de instalar en la barra de direcciones (a la derecha).',
    'Si no aparece, abre el menú ⋮ y elige «Instalar» o «Guardar y compartir > Instalar página como aplicación».',
    'Confirma con «Instalar». Se abrirá como una app propia en tu computador.',
  ],
}

function InstallHelp({
  platform,
  appName,
  onClose,
}: {
  platform: Platform
  appName: string
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Cómo instalar la app"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-brand border border-line bg-surface p-6 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-bold text-primary">Instalar {appName}</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
          {STEPS[platform].map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-brand bg-primary px-4 py-2 font-semibold text-primary-ink"
        >
          Entendido
        </button>
      </div>
    </div>
  )
}

interface Props {
  className?: string
  /** Texto del botón */
  label?: string
  /** Nombre de la app que se muestra en las instrucciones */
  appName?: string
  /** Estilo de enlace pequeño (para encabezados) en vez de botón grande */
  compact?: boolean
}

export default function InstallButton({
  className = '',
  label = 'Instalar app',
  appName = brand.name,
  compact = false,
}: Props) {
  const { installed, canPrompt, platform, install } = useInstall()
  const [helpOpen, setHelpOpen] = useState(false)

  if (installed) return null

  async function handleClick() {
    if (canPrompt) {
      await install()
    } else {
      setHelpOpen(true)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? `text-primary underline ${className}`
            : `rounded-brand border border-primary px-6 py-3 font-semibold text-primary ${className}`
        }
      >
        {label}
      </button>
      {helpOpen && <InstallHelp platform={platform} appName={appName} onClose={() => setHelpOpen(false)} />}
    </>
  )
}
