import { Link } from 'react-router-dom'

export default function Placeholder({ title, step }: { title: string; step: string }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-3xl font-bold text-primary">{title}</h1>
      <p className="mt-3 text-muted">Esta pantalla se construye en {step}.</p>
      <Link to="/" className="mt-6 inline-block text-primary underline">
        Volver al inicio
      </Link>
    </main>
  )
}
