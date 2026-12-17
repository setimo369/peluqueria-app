import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  friendlyError,
  getBusinessHours,
  getServices,
  getSettings,
  getStaff,
  getStaffServices,
} from '../lib/api'
import type { BusinessHour, BusinessSettings, Service, Staff, StaffService } from '../lib/types'

interface BusinessData {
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
  const [data, setData] = useState<BusinessData>(initial)

  const reload = useCallback(async () => {
    try {
      const [settings, services, staff, staffServices, hours] = await Promise.all([
        getSettings(),
        getServices(),
        getStaff(),
        getStaffServices(),
        getBusinessHours(),
      ])
      setData({ settings, services, staff, staffServices, hours, loading: false, error: null })
    } catch (e) {
      console.error(e)
      setData((d) => ({ ...d, loading: false, error: friendlyError(e) }))
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  return <BusinessContext.Provider value={{ ...data, reload }}>{children}</BusinessContext.Provider>
}

export function useBusiness(): BusinessState {
  const ctx = useContext(BusinessContext)
  if (!ctx) throw new Error('useBusiness debe usarse dentro de BusinessProvider')
  return ctx
}
