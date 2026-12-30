import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { brand } from '../brand.config'
import { useBusiness } from '../context/BusinessContext'
import WhatsAppFab from './WhatsAppFab'

export default function Layout({ title, children }: { title: string; children: ReactNode }) {
  const { basePath, settings } = useBusiness()
  const homePath = basePath || '/'
  const businessName = settings?.business_name || brand.name

  return (
    <div className="min-h-screen pb-24">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to={homePath} className="font-display text-lg font-bold text-primary">
            {businessName}
          </Link>
          <Link to={homePath} className="text-sm text-muted">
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
