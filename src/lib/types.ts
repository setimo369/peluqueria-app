export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'

export interface BusinessSettings {
  id: number
  business_name: string
  timezone: string
  currency_symbol: string
  multi_staff: boolean
  slot_interval_min: number
  min_notice_hours: number
  max_advance_days: number
  cancel_limit_hours: number
  auto_confirm: boolean
  reminder_hours_before: number
  max_active_per_client: number
  whatsapp: string | null
  address: string | null
  maps_url: string | null
  latitude: number | null
  longitude: number | null
}

export interface Service {
  id: string
  name: string
  description: string | null
  category: string | null
  price: number
  duration_min: number
  photo_url: string | null
  active: boolean
  sort_order: number
}

export interface Staff {
  id: string
  name: string
  bio: string | null
  photo_url: string | null
  active: boolean
  sort_order: number
}

export interface StaffService {
  staff_id: string
  service_id: string
}

export interface BusinessHour {
  id: string
  staff_id: string
  weekday: number // 0 = domingo ... 6 = sábado
  start_time: string // "HH:MM:SS"
  end_time: string
}

export interface Slot {
  staff_id: string
  slot_start: string // ISO con zona horaria
}

export interface BookingResult {
  appointment_id: string
  manage_token: string
  staff_id: string
  starts_at: string
  ends_at: string
}

export interface AppointmentView {
  appointment_id: string
  status: AppointmentStatus
  starts_at: string
  ends_at: string
  service_id: string
  service_name: string
  price: number
  staff_id: string
  staff_name: string
  client_name: string
  can_modify: boolean
}

export interface BookingInput {
  serviceId: string
  startsAt: string
  fullName: string
  phone: string
  email?: string
  notes?: string
  staffId?: string | null
}

// ---------- Panel administrativo ----------
export interface AdminAppointment {
  id: string
  client_id: string
  staff_id: string
  service_id: string
  starts_at: string
  ends_at: string
  status: AppointmentStatus
  price: number
  notes: string | null
  manage_token: string
  reminder_sent_at: string | null
  created_at: string
  clients: { full_name: string; phone: string; email: string | null } | null
  services: { name: string } | null
  staff: { name: string } | null
}

export interface Client {
  id: string
  full_name: string
  phone: string
  email: string | null
  notes: string | null
  created_at: string
}

export interface ClientRow extends Client {
  appointments: { count: number }[]
}

export interface ClientAppointment {
  id: string
  starts_at: string
  status: AppointmentStatus
  price: number
  services: { name: string } | null
  staff: { name: string } | null
}

export interface BlockedSlot {
  id: string
  staff_id: string | null
  starts_at: string
  ends_at: string
  reason: string | null
}
