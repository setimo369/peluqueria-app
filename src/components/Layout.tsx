import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { brand } from '../brand.config'
import WhatsAppFab from './WhatsAppFab'

export default function Layout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen pb-24">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/" className="font-display text-lg font-bold text-primary">
            {brand.name}
          </Link>
          <Link to="/" className="text-sm text-muted">
            Inicio
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="mb-6 text-2xl font-bold">{title}</h1>
        {children}
      </main>
      <WhatsAppFab />
    </div>
  )
}
