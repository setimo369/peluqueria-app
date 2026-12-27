import { supabase } from './supabase'
import type {
  AppointmentView,
  BookingInput,
  BookingResult,
  Business,
  BusinessHour,
  BusinessSettings,
  Service,
  Slot,
  Staff,
  StaffService,
} from './types'

export const DEFAULT_BUSINESS_ID = '00000000-0000-0000-0000-000000000001'

const RESERVED_SLUGS = new Set(['reservar', 'cita', 'admin', 'superadmin'])

/** Detecta el slug del negocio desde la ruta actual (ej. /salon-bella/reservar -> salon-bella) */
export function getSlugFromPath(pathname = window.location.pathname): string | null {
  const first = pathname.split('/').filter(Boolean)[0]?.toLowerCase()
  if (!first || RESERVED_SLUGS.has(first)) return null
  return first
}

const ERROR_MESSAGES: Record<string, string> = {
  SLOT_NOT_AVAILABLE: 'Ese horario ya no está disponible. Elige otro, por favor.',
  APPOINTMENT_NOT_FOUND: 'No encontramos esa cita. Revisa tu enlace.',
  APPOINTMENT_NOT_ACTIVE: 'Esta cita ya no está activa.',
  CHANGE_WINDOW_PASSED: 'Ya pasó el tiempo límite para cancelar o cambiar esta cita. Escríbenos por WhatsApp.',
  TOO_MANY_ACTIVE_BOOKINGS: 'Ya tienes varias citas pendientes. Cancela una o espera a que pase.',
  INVALID_NAME: 'Escribe tu nombre completo.',
  INVALID_PHONE: 'Escribe un número de teléfono válido, con código de país.',
  SERVICE_NOT_FOUND: 'Ese servicio ya no está disponible.',
  NOT_SUPER_ADMIN: 'Solo el administrador maestro puede crear nuevos negocios.',
}

export function friendlyError(e: unknown): string {
  const message =
    e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : ''
  for (const [code, text] of Object.entries(ERROR_MESSAGES)) {
    if (message.includes(code)) return text
  }
  return 'Ocurrió un error inesperado. Inténtalo de nuevo.'
}

export function getErrorCode(e: unknown): string | null {
  const message =
    e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : ''
  return Object.keys(ERROR_MESSAGES).find((code) => message.includes(code)) ?? null
}

export function check<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw res.error
  return res.data as T
}

export async function resolveBusiness(slug?: string | null): Promise<Business> {
  const targetSlug = slug ?? getSlugFromPath()
  if (targetSlug) {
    return check(
      await supabase.from('businesses').select('*').eq('slug', targetSlug).eq('active', true).single(),
    )
  }
  return check(await supabase.from('businesses').select('*').eq('id', DEFAULT_BUSINESS_ID).single())
}

// ---------- Lectura pública por negocio ----------
export async function getSettings(businessId = DEFAULT_BUSINESS_ID): Promise<BusinessSettings> {
  return check(
    await supabase.from('business_settings').select('*').eq('business_id', businessId).single(),
  )
}

export async function getServices(businessId = DEFAULT_BUSINESS_ID): Promise<Service[]> {
  return check(
    await supabase
      .from('services')
      .select('*')
      .eq('business_id', businessId)
      .eq('active', true)
      .order('sort_order'),
  )
}

export async function getStaff(businessId = DEFAULT_BUSINESS_ID): Promise<Staff[]> {
  return check(
    await supabase
      .from('staff')
      .select('*')
      .eq('business_id', businessId)
      .eq('active', true)
      .order('sort_order'),
  )
}

export async function getStaffServices(businessId = DEFAULT_BUSINESS_ID): Promise<StaffService[]> {
  const staffRows = await getStaff(businessId)
  if (staffRows.length === 0) return []
  const ids = staffRows.map((s) => s.id)
  return check(await supabase.from('staff_services').select('*').in('staff_id', ids))
}

export async function getBusinessHours(businessId = DEFAULT_BUSINESS_ID): Promise<BusinessHour[]> {
  return check(
    await supabase
      .from('business_hours')
      .select('*')
      .eq('business_id', businessId)
      .order('weekday'),
  )
}

// ---------- Reservas (funciones SQL) ----------
export async function getAvailableSlots(args: {
  serviceId: string
  date: string
  staffId?: string | null
  excludeAppointmentId?: string | null
}): Promise<Slot[]> {
  return check(
    await supabase.rpc('get_available_slots', {
      p_service_id: args.serviceId,
      p_date: args.date,
      p_staff_id: args.staffId ?? null,
      p_exclude_appointment: args.excludeAppointmentId ?? null,
    }),
  )
}

export async function bookAppointment(input: BookingInput): Promise<BookingResult> {
  const rows = check<BookingResult[]>(
    await supabase.rpc('book_appointment', {
      p_service_id: input.serviceId,
      p_starts_at: input.startsAt,
      p_full_name: input.fullName,
      p_phone: input.phone,
      p_email: input.email ?? null,
      p_notes: input.notes ?? null,
      p_staff_id: input.staffId ?? null,
    }),
  )
  return rows[0]
}

export async function getAppointmentByToken(token: string): Promise<AppointmentView | null> {
  const rows = check<AppointmentView[]>(
    await supabase.rpc('get_appointment_by_token', { p_token: token }),
  )
  return rows[0] ?? null
}

export async function cancelAppointmentByToken(token: string): Promise<void> {
  check(await supabase.rpc('cancel_appointment_by_token', { p_token: token }))
}

export async function rescheduleAppointmentByToken(
  token: string,
  newStartsAt: string,
  staffId?: string | null,
): Promise<BookingResult> {
  const rows = check<BookingResult[]>(
    await supabase.rpc('reschedule_appointment_by_token', {
      p_token: token,
      p_new_starts_at: newStartsAt,
      p_staff_id: staffId ?? null,
    }),
  )
  return rows[0]
}
