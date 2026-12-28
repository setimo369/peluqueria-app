import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import {
  friendlyError,
  getBusinessHours,
  getServices,
  getSettings,
  getSlugFromPath,
  getStaff,
  getStaffServices,
  resolveBusiness,
} from '../lib/api'
import type {
  Business,
  BusinessHour,
  BusinessRubro,
  BusinessSettings,
  Service,
  Staff,
  StaffService,
} from '../lib/types'

const RUBRO_THEMES: Record<
  BusinessRubro,
  {
    bg: string
    surface: string
    text: string
    muted: string
    border: string
    primary: string
    primaryText: string
    accent: string
  }
> = {
  barberia: {
    bg: '17 17 17',
    surface: '26 26 26',
    text: '245 245 245',
    muted: '163 163 163',
    border: '45 45 45',
    primary: '212 175 55',
    primaryText: '17 17 17',
    accent: '212 175 55',
  },
  peluqueria: {
    bg: '15 23 42',
    surface: '30 41 59',
    text: '248 250 252',
    muted: '148 163 184',
    border: '51 65 85',
    primary: '56 189 248',
    primaryText: '15 23 42',
    accent: '125 211 252',
  },
  salon: {
    bg: '28 16 24',
    surface: '44 24 38',
    text: '253 242 248',
    muted: '216 180 200',
    border: '74 40 64',
    primary: '244 114 182',
    primaryText: '28 16 24',
    accent: '249 168 212',
  },
}

function applyPalette(rubro: BusinessRubro) {
  const palette = RUBRO_THEMES[rubro] ?? RUBRO_THEMES.barberia
  const root = document.documentElement
  root.style.setProperty('--c-bg', palette.bg)
  root.style.setProperty('--c-surface', palette.surface)
  root.style.setProperty('--c-text', palette.text)
  root.style.setProperty('--c-muted', palette.muted)
  root.style.setProperty('--c-border', palette.border)
  root.style.setProperty('--c-primary', palette.primary)
  root.style.setProperty('--c-primary-text', palette.primaryText)
  root.style.setProperty('--c-accent', palette.accent)
}

interface BusinessData {
  business: Business | null
  basePath: string
  settings: BusinessSettings | null
  services: Service[]
  staff: Staff[]
  staffServices: StaffService[]
  hours: BusinessHour[]
  loading: boolean
  error: string | null
}

interface BusinessState extends BusinessData {
  reload: () => Promise<void>
}

function readCache(slug: string | null, basePath: string): BusinessData | null {
  try {
    const raw = localStorage.getItem(`tenant_cache_${slug || 'default'}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<BusinessData>
    if (parsed.business) applyPalette(parsed.business.rubro)
    return {
      business: parsed.business ?? null,
      basePath,
      settings: parsed.settings ?? null,
      services: parsed.services ?? [],
      staff: parsed.staff ?? [],
      staffServices: parsed.staffServices ?? [],
      hours: parsed.hours ?? [],
      loading: false,
      error: null,
    }
  } catch {
    return null
  }
}

const emptyData = (basePath: string): BusinessData => ({
  business: null,
  basePath,
  settings: null,
  services: [],
  staff: [],
  staffServices: [],
  hours: [],
  loading: true,
  error: null,
})

const BusinessContext = createContext<BusinessState | null>(null)

export function BusinessProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const slug = getSlugFromPath(location.pathname)
  const basePath = slug ? `/${slug}` : ''
  const [data, setData] = useState<BusinessData>(
    () => readCache(slug, basePath) ?? emptyData(basePath),
  )

  const reload = useCallback(async () => {
    try {
      if (!slug) { applyPalette('barberia'); setData((d) => ({ ...d, business: null, settings: null, loading: false, error: null })); return; } const business = await resolveBusiness(slug)
      applyPalette(business.rubro)
      const [settings, services, staff, staffServices, hours] = await Promise.all([
        getSettings(business.id),
        getServices(business.id),
        getStaff(business.id),
        getStaffServices(business.id),
        getBusinessHours(business.id),
      ])
      const fresh: BusinessData = {
        business,
        basePath,
        settings,
        services,
        staff,
        staffServices,
        hours,
        loading: false,
        error: null,
      }
      setData(fresh)
      try {
        localStorage.setItem(
          `tenant_cache_${slug || 'default'}`,
          JSON.stringify({ business, settings, services, staff, staffServices, hours }),
        )
      } catch {
        // sin espacio en localStorage
      }
    } catch (e) {
      console.error(e)
      setData((d) => ({
        ...d,
        basePath,
        loading: false,
        error: slug ? 'No encontramos este negocio o está inactivo.' : friendlyError(e),
      }))
    }
  }, [slug, basePath])

  useEffect(() => {
    const cached = readCache(slug, basePath)
    setData(cached ?? emptyData(basePath))
    void reload()
  }, [slug, basePath, reload])

  useEffect(() => {
    if (!data.business || !data.settings) return
    const isAdmin = location.pathname.includes('/admin')
    const name = isAdmin ? `${data.settings.business_name} Admin` : data.settings.business_name
    const startUrl = isAdmin
      ? `${window.location.origin}${data.basePath}/admin`
      : `${window.location.origin}${data.basePath || '/'}`
    const scopeUrl = `${window.location.origin}${data.basePath || '/'}`
    const iconSrc = data.business.logo_url || `${window.location.origin}/icons/icon-512.png`
    const manifest = {
      id: startUrl,
      name,
      short_name: name.slice(0, 24),
      start_url: startUrl,
      scope: scopeUrl,
      display: 'standalone',
      orientation: 'any',
      background_color: '#111111',
      theme_color: '#111111',
      icons: [
        { src: iconSrc, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: iconSrc, sizes: '512x512', type: 'image/png', purpose: 'any' },
      ],
    }
    const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' })
    const blobUrl = URL.createObjectURL(blob)
    let link = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null
    if (!link) {
      link = document.createElement('link')
      link.rel = 'manifest'
      document.head.appendChild(link)
    }
    link.href = blobUrl
    const appleIcon = document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement | null
    if (appleIcon && data.business.logo_url) appleIcon.href = data.business.logo_url
    return () => URL.revokeObjectURL(blobUrl)
  }, [data.business, data.settings, data.basePath, location.pathname])

  return <BusinessContext.Provider value={{ ...data, reload }}>{children}</BusinessContext.Provider>
}

export function useBusiness(): BusinessState {
  const ctx = useContext(BusinessContext)
  if (!ctx) throw new Error('useBusiness debe usarse dentro de BusinessProvider')
  return ctx
}

