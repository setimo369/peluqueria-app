import { supabase } from './supabase'
import type {
  AppointmentView,
  BookingInput,
  BookingResult,
  BusinessHour,
  BusinessSettings,
  Service,
  Slot,
  Staff,
  StaffService,
} from './types'

// Códigos de error que devuelven las funciones SQL -> mensaje para el cliente
const ERROR_MESSAGES: Record<string, string> = {
  SLOT_NOT_AVAILABLE: 'Ese horario ya no está disponible. Elige otro, por favor.',
  APPOINTMENT_NOT_FOUND: 'No encontramos esa cita. Revisa tu enlace.',
  APPOINTMENT_NOT_ACTIVE: 'Esta cita ya no está activa.',
  CHANGE_WINDOW_PASSED: 'Ya pasó el tiempo límite para cancelar o cambiar esta cita. Escríbenos por WhatsApp.',
  TOO_MANY_ACTIVE_BOOKINGS: 'Ya tienes varias citas pendientes. Cancela una o espera a que pase.',
  INVALID_NAME: 'Escribe tu nombre completo.',
  INVALID_PHONE: 'Escribe un número de teléfono válido, con código de país.',
  SERVICE_NOT_FOUND: 'Ese servicio ya no está disponible.',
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

// ---------- Lectura pública ----------
export async function getSettings(): Promise<BusinessSettings> {
  return check(await supabase.from('business_settings').select('*').eq('id', 1).single())
}

export async function getServices(): Promise<Service[]> {
  return check(
    await supabase.from('services').select('*').eq('active', true).order('sort_order'),
  )
}

export async function getStaff(): Promise<Staff[]> {
  return check(await supabase.from('staff').select('*').eq('active', true).order('sort_order'))
}

export async function getStaffServices(): Promise<StaffService[]> {
  return check(await supabase.from('staff_services').select('*'))
}

export async function getBusinessHours(): Promise<BusinessHour[]> {
  return check(await supabase.from('business_hours').select('*').order('weekday'))
}

// ---------- Reservas (funciones SQL) ----------
export async function getAvailableSlots(args: {
  serviceId: string
  date: string // YYYY-MM-DD (hora local del negocio)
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
