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
  { bg: string; surface: string; ink: string; muted: string; line: string; primary: string; primaryInk: string }
> = {
  barberia: {
    bg: '17 17 17',
    surface: '26 26 26',
    ink: '245 245 245',
    muted: '163 163 163',
    line: '45 45 45',
    primary: '212 175 55',
    primaryInk: '17 17 17',
  },
  peluqueria: {
    bg: '15 23 42',
    surface: '30 41 59',
    ink: '248 250 252',
    muted: '148 163 184',
    line: '51 65 85',
    primary: '56 189 248',
    primaryInk: '15 23 42',
  },
  salon: {
    bg: '28 16 24',
    surface: '44 24 38',
    ink: '253 242 248',
    muted: '216 180 200',
    line: '74 40 64',
    primary: '244 114 182',
    primaryInk: '28 16 24',
  },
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

const initial: BusinessData = {
  business: null,
  basePath: '',
  settings: null,
  services: [],
  staff: [],
  staffServices: [],
  hours: [],
  loading: true,
  error: null,
}

const BusinessContext = createContext<BusinessState | null>(null)

export function BusinessProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const slug = getSlugFromPath(location.pathname)
  const basePath = slug ? `/${slug}` : ''
  const [data, setData] = useState<BusinessData>(initial)

  const reload = useCallback(async () => {
    try {
      const business = await resolveBusiness(slug)
      const [settings, services, staff, staffServices, hours] = await Promise.all([
        getSettings(business.id),
        getServices(business.id),
        getStaff(business.id),
        getStaffServices(business.id),
        getBusinessHours(business.id),
      ])
      setData({
        business,
        basePath,
        settings,
        services,
        staff,
        staffServices,
        hours,
        loading: false,
        error: null,
      })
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
    setData((d) => ({ ...d, loading: true, error: null }))
    void reload()
  }, [reload])

  useEffect(() => {
    const rubro = data.business?.rubro ?? 'barberia'
    const palette = RUBRO_THEMES[rubro] ?? RUBRO_THEMES.barberia
    const root = document.documentElement
    root.style.setProperty('--color-bg', palette.bg)
    root.style.setProperty('--color-surface', palette.surface)
    root.style.setProperty('--color-ink', palette.ink)
    root.style.setProperty('--color-muted', palette.muted)
    root.style.setProperty('--color-line', palette.line)
    root.style.setProperty('--color-primary', palette.primary)
    root.style.setProperty('--color-primary-ink', palette.primaryInk)
  }, [data.business?.rubro])

  return <BusinessContext.Provider value={{ ...data, reload }}>{children}</BusinessContext.Provider>
}

export function useBusiness(): BusinessState {
  const ctx = useContext(BusinessContext)
  if (!ctx) throw new Error('useBusiness debe usarse dentro de BusinessProvider')
  return ctx
}
