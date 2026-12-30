import { useState } from 'react'
import { Link } from 'react-router-dom'
import InstallButton from '../components/InstallButton'

interface Product {
  id: string
  name: string
  badge: string
  description: string
  demoUrl?: string
  internalDemo?: string
  ready: boolean
}

const BLOCK_1: Product[] = [
  {
    id: 'barberias',
    name: 'Barberías, Peluquerías y Salones',
    badge: 'Listo para activar',
    description: 'Catálogo visual, reservas online 24/7, panel administrativo aislado y app instalable (PWA).',
    internalDemo: '/sr-corte',
    ready: true,
  },
  {
    id: 'flotaia',
    name: 'FlotaIA Enterprise',
    badge: 'Listo para activar',
    description: 'Control vehicular, documental y auditoría de ruta para flotas, camiones y cooperativas.',
    ready: true,
  },
  {
    id: 'el-casero',
    name: 'El Casero · Calculadora',
    badge: 'Listo para activar',
    description: 'Calculadora inteligente de ganancias, costos y márgenes diseñada para comerciantes.',
    ready: true,
  },
]

const BLOCK_2: Product[] = [
  {
    id: 'kity',
    name: 'KITY · Servicios que cuidan',
    badge: 'Próximamente',
    description: 'Gestión de servicios de limpieza, agenda de personal y control de clientes.',
    ready: false,
  },
  {
    id: 'concretapp',
    name: 'ConcretApp',
    badge: 'Próximamente',
    description: 'Control operativo y despachos para plantas de hormigón.',
    ready: false,
  },
  {
    id: 'septimo-via',
    name: 'Séptimo Vía IA',
    badge: 'Próximamente',
    description: 'Asistente de ingeniería civil y vialidad potenciado con inteligencia artificial.',
    ready: false,
  },
  {
    id: 'audiovisual',
    name: 'Área Audiovisual SETII',
    badge: 'Próximamente',
    description: 'Producción multimedia, contenido comercial y automatización visual para marcas.',
    ready: false,
  },
]

export default function SetiiShowcase() {
  const [cart, setCart] = useState<Product[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [plan, setPlan] = useState<'Mensual' | 'Semestral' | 'Anual'>('Mensual')
  const [buyerEmail, setBuyerEmail] = useState('')
  const [bizName, setBizName] = useState('')
  const [receiptName, setReceiptName] = useState<string | null>(null)
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null)

  function addToCart(p: Product) {
    setCart((prev) => (prev.some((x) => x.id === p.id) ? prev : [...prev, p]))
    setCartOpen(true)
  }

  function removeFromCart(id: string) {
    setCart((prev) => prev.filter((x) => x.id !== id))
  }

  const waText = encodeURIComponent(
    `Hola SETII, quiero adquirir:\n` +
      cart.map((c) => `• ${c.name}`).join('\n') +
      `\nPlan: ${plan}` +
      `\nNegocio: ${bizName || '(Por definir)'}` +
      `\nCorreo para recibir enlace: ${buyerEmail || '(Por definir)'}` +
      `\nAdjunto mi comprobante de pago por QR/Transferencia.`,
  )

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="SETII"
              className="h-14 w-14 rounded-brand border border-line object-cover"
            />
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                SETII · Tecnología que transforma empresas
              </span>
              <h1 className="text-xl font-bold sm:text-2xl">Vitrina de Aplicaciones</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <InstallButton compact label="Instalar SETII" appName="SETII" />
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="rounded-brand bg-primary px-4 py-2 text-xs font-bold text-primary-ink"
            >
              Carrito ({cart.length})
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-8">
        <section className="rounded-brand border border-line bg-surface p-6 text-center">
          <h2 className="text-2xl font-extrabold text-primary sm:text-3xl">
            Elige tu app, pruébala y actívala hoy mismo
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted">
            Soluciones listas para operar en minutos. Prueba la demo, instálala en tu celular y
            adquiérela por QR o transferencia bancaria.
          </p>
        </section>

        <section>
          <h3 className="mb-4 text-lg font-bold">Bloque 1 · Listas para activar hoy</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            {BLOCK_1.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-brand border border-line bg-surface p-5"
              >
                <div>
                  <span className="inline-block rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                    {p.badge}
                  </span>
                  <h4 className="mt-2 text-lg font-bold text-ink">{p.name}</h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{p.description}</p>
                </div>

                <div className="mt-5 space-y-2">
                  <div className="flex gap-2">
                    {p.internalDemo ? (
                      <Link
                        to={p.internalDemo}
                        className="flex-1 rounded-brand border border-primary px-3 py-1.5 text-center text-xs font-semibold text-primary"
                      >
                        Probar Demo
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(p)}
                        className="flex-1 rounded-brand border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary"
                      >
                        Solicitar Demo
                      </button>
                    )}
                    <InstallButton compact label="Instalar" appName={p.name} />
                  </div>
                  <button
                    type="button"
                    onClick={() => addToCart(p)}
                    className="w-full rounded-brand bg-primary px-3 py-2 text-xs font-bold text-primary-ink"
                  >
                    + Agregar al carrito / Adquirir
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-4 text-lg font-bold">Bloque 2 · En expansión</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BLOCK_2.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-brand border border-line bg-surface/60 p-4"
              >
                <div>
                  <span className="inline-block rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                    {p.badge}
                  </span>
                  <h4 className="mt-2 font-bold text-ink">{p.name}</h4>
                  <p className="mt-1 text-xs text-muted">{p.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => addToCart(p)}
                  className="mt-4 w-full rounded-brand border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:border-primary hover:text-ink"
                >
                  Reservar / Consultar
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>

      {cartOpen && (
        <div
          onClick={() => setCartOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-brand border border-line bg-surface p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="text-lg font-bold">Tu pedido SETII</h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="text-xl font-bold text-muted hover:text-ink"
              >
                ×
              </button>
            </div>

            {cart.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">
                Tu carrito está vacío. Elige una app para empezar.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <ul className="space-y-2">
                  {cart.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between rounded-brand border border-line bg-bg px-3 py-2 text-xs"
                    >
                      <span className="font-semibold">{item.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="text-red-400 underline"
                      >
                        Quitar
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="rounded-brand border border-line bg-bg p-3 text-xs text-muted">
                  <p className="font-bold text-ink">Instrucciones de pago (QR / Transferencia):</p>
                  <p className="mt-1">1. Elige tu plan y completa tus datos abajo.</p>
                  <p>2. Realiza el pago por QR o transferencia bancaria.</p>
                  <p>3. Envía tu comprobante por WhatsApp para recibir tu enlace al correo.</p>
                </div>

                <div className="space-y-2 text-xs">
                  <select
                    value={plan}
                    onChange={(e) => setPlan(e.target.value as 'Mensual' | 'Semestral' | 'Anual')}
                    className="w-full rounded-brand border border-line bg-bg px-3 py-2 text-ink"
                  >
                    <option value="Mensual">Plan Mensual</option>
                    <option value="Semestral">Plan Semestral</option>
                    <option value="Anual">Plan Anual</option>
                  </select>
                  <input
                    type="text"
                    value={bizName}
                    onChange={(e) => setBizName(e.target.value)}
                    placeholder="Nombre de tu negocio"
                    className="w-full rounded-brand border border-line bg-bg px-3 py-2 text-ink"
                  />
                  <input
                    type="email"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    placeholder="Tu correo para recibir el enlace"
                    className="w-full rounded-brand border border-line bg-bg px-3 py-2 text-ink"
                  />
                  <label className="block rounded-brand border border-dashed border-line bg-bg p-2.5 text-center cursor-pointer hover:border-primary">
                    <span className="font-semibold text-primary">
                      {receiptName ? `Comprobante: ${receiptName}` : '+ Adjuntar foto del recibo / comprobante'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        setReceiptName(file.name)
                        setReceiptPreview(URL.createObjectURL(file))
                      }}
                    />
                  </label>
                  {receiptPreview && (
                    <img
                      src={receiptPreview}
                      alt="Comprobante"
                      className="mx-auto max-h-28 rounded-brand border border-line object-contain"
                    />
                  )}
                </div>

                <a
                  href={`https://wa.me/?text=${waText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full rounded-brand bg-emerald-600 px-4 py-2.5 text-center text-xs font-bold text-white hover:bg-emerald-500"
                >
                  Enviar pedido y comprobante por WhatsApp
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
