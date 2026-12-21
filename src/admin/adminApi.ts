import { check } from '../lib/api'
import { supabase } from '../lib/supabase'
import type {
  AdminAppointment,
  AppointmentStatus,
  BlockedSlot,
  BusinessHour,
  BusinessSettings,
  Client,
  ClientAppointment,
  ClientRow,
  Service,
  Staff,
  StaffService,
} from '../lib/types'

// ---------- Errores ----------
export function adminError(e: unknown): string {
  const err = e as { code?: string; message?: string } | null
  if (err?.code === '23P01') return 'Ese horario choca con otra cita de ese profesional.'
  if (err?.code === '23503')
    return 'No se puede eliminar porque tiene citas o datos asociados. Mejor desactívalo.'
  if (err?.code === '23505') return 'Ya existe un registro con esos datos.'
  if (err?.message) return err.message
  return 'Ocurrió un error inesperado.'
}

// Citas creadas desde este mismo panel: no deben disparar el aviso de "nueva reserva"
export const ownInserts = new Set<string>()

// ---------- Citas ----------
const APPT_SELECT = '*, clients(full_name, phone, email), services(name), staff(name)'

export async function listAppointmentsBetween(fromIso: string, toIso: string) {
  return check<AdminAppointment[]>(
    await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .gte('starts_at', fromIso)
      .lt('starts_at', toIso)
      .order('starts_at'),
  )
}

export async function listPendingAppointments() {
  return check<AdminAppointment[]>(
    await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .eq('status', 'pending')
      .gte('ends_at', new Date().toISOString())
      .order('starts_at'),
  )
}

/** Citas activas que empiezan dentro de las próximas N horas (cola de recordatorios) */
export async function listUpcomingActive(hours: number) {
  const now = Date.now()
  return check<AdminAppointment[]>(
    await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .in('status', ['pending', 'confirmed'])
      .gt('starts_at', new Date(now).toISOString())
      .lte('starts_at', new Date(now + hours * 3_600_000).toISOString())
      .order('starts_at'),
  )
}

export async function markReminderSent(id: string) {
  check(
    await supabase.from('appointments').update({ reminder_sent_at: new Date().toISOString() }).eq('id', id),
  )
}

export async function getAppointment(id: string) {
  return check<AdminAppointment>(
    await supabase.from('appointments').select(APPT_SELECT).eq('id', id).single(),
  )
}

export async function countPending(): Promise<number> {
  const { count, error } = await supabase
    .from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending')
    .gte('ends_at', new Date().toISOString())
  if (error) throw error
  return count ?? 0
}

export async function setAppointmentStatus(id: string, status: AppointmentStatus) {
  check(
    await supabase
      .from('appointments')
      .update({ status, cancelled_at: status === 'cancelled' ? new Date().toISOString() : null })
      .eq('id', id),
  )
}

export async function moveAppointment(
  id: string,
  args: { startsAt: string; endsAt: string; staffId: string },
) {
  check(
    await supabase
      .from('appointments')
      .update({
        starts_at: args.startsAt,
        ends_at: args.endsAt,
        staff_id: args.staffId,
        reminder_sent_at: null,
      })
      .eq('id', id),
  )
}

export async function createAppointment(input: {
  serviceId: string
  staffId: string
  startsAt: string
  fullName: string
  phone: string
  email?: string
  notes?: string
  status: AppointmentStatus
}): Promise<string> {
  const client = check<Client>(
    await supabase
      .from('clients')
      .upsert(
        {
          full_name: input.fullName,
          phone: input.phone,
          ...(input.email ? { email: input.email } : {}),
        },
        { onConflict: 'phone' },
      )
      .select()
      .single(),
  )
  const appt = check<{ id: string }>(
    await supabase
      .from('appointments')
      .insert({
        client_id: client.id,
        staff_id: input.staffId,
        service_id: input.serviceId,
        starts_at: input.startsAt,
        status: input.status,
        notes: input.notes ?? null,
      })
      .select('id')
      .single(),
  )
  ownInserts.add(appt.id)
  return appt.id
}

// ---------- Servicios ----------
export interface ServiceInput {
  id?: string
  name: string
  description: string | null
  category: string | null
  price: number
  duration_min: number
  photo_url: string | null
  active: boolean
  sort_order: number
}

export async function listAllServices() {
  return check<Service[]>(
    await supabase.from('services').select('*').order('sort_order').order('name'),
  )
}

export async function listAllStaffServices() {
  return check<StaffService[]>(await supabase.from('staff_services').select('*'))
}

async function syncServiceStaff(serviceId: string, staffIds: string[]) {
  const current = check<StaffService[]>(
    await supabase.from('staff_services').select('*').eq('service_id', serviceId),
  )
  const have = new Set(current.map((c) => c.staff_id))
  const want = new Set(staffIds)
  const add = staffIds.filter((id) => !have.has(id)).map((id) => ({ staff_id: id, service_id: serviceId }))
  const remove = current.filter((c) => !want.has(c.staff_id)).map((c) => c.staff_id)
  if (add.length) check(await supabase.from('staff_services').insert(add))
  if (remove.length)
    check(await supabase.from('staff_services').delete().eq('service_id', serviceId).in('staff_id', remove))
}

export async function saveService(input: ServiceInput, staffIds: string[]) {
  const { id, ...fields } = input
  let serviceId = id
  if (id) {
    check(await supabase.from('services').update(fields).eq('id', id))
  } else {
    serviceId = check<{ id: string }>(
      await supabase.from('services').insert(fields).select('id').single(),
    ).id
  }
  await syncServiceStaff(serviceId as string, staffIds)
}

export async function setServiceActive(id: string, active: boolean) {
  check(await supabase.from('services').update({ active }).eq('id', id))
}

export async function deleteService(id: string) {
  check(await supabase.from('services').delete().eq('id', id))
}

// ---------- Equipo ----------
export interface StaffInput {
  id?: string
  name: string
  bio: string | null
  photo_url: string | null
  active: boolean
  sort_order: number
}

export async function listAllStaff() {
  return check<Staff[]>(await supabase.from('staff').select('*').order('sort_order').order('name'))
}

async function syncStaffServices(staffId: string, serviceIds: string[]) {
  const current = check<StaffService[]>(
    await supabase.from('staff_services').select('*').eq('staff_id', staffId),
  )
  const have = new Set(current.map((c) => c.service_id))
  const want = new Set(serviceIds)
  const add = serviceIds.filter((id) => !have.has(id)).map((id) => ({ staff_id: staffId, service_id: id }))
  const remove = current.filter((c) => !want.has(c.service_id)).map((c) => c.service_id)
  if (add.length) check(await supabase.from('staff_services').insert(add))
  if (remove.length)
    check(await supabase.from('staff_services').delete().eq('staff_id', staffId).in('service_id', remove))
}

export async function saveStaff(
  input: StaffInput,
  serviceIds: string[],
  copyHoursFrom: string | null,
) {
  const { id, ...fields } = input
  let staffId = id
  if (id) {
    check(await supabase.from('staff').update(fields).eq('id', id))
  } else {
    staffId = check<{ id: string }>(await supabase.from('staff').insert(fields).select('id').single()).id
  }
  await syncStaffServices(staffId as string, serviceIds)
  if (!id && copyHoursFrom) {
    const rows = check<BusinessHour[]>(
      await supabase.from('business_hours').select('*').eq('staff_id', copyHoursFrom),
    )
    if (rows.length) {
      check(
        await supabase.from('business_hours').insert(
          rows.map((r) => ({
            staff_id: staffId,
            weekday: r.weekday,
            start_time: r.start_time,
            end_time: r.end_time,
          })),
        ),
      )
    }
  }
}

export async function setStaffActive(id: string, active: boolean) {
  check(await supabase.from('staff').update({ active }).eq('id', id))
}

export async function deleteStaff(id: string) {
  check(await supabase.from('staff').delete().eq('id', id))
}

// ---------- Horarios y bloqueos ----------
export async function listAllHours() {
  return check<BusinessHour[]>(
    await supabase.from('business_hours').select('*').order('weekday').order('start_time'),
  )
}

export async function replaceHours(
  staffId: string,
  ranges: { weekday: number; start: string; end: string }[],
) {
  const old = check<{ id: string }[]>(
    await supabase.from('business_hours').select('id').eq('staff_id', staffId),
  )
  if (ranges.length) {
    check(
      await supabase.from('business_hours').insert(
        ranges.map((r) => ({
          staff_id: staffId,
          weekday: r.weekday,
          start_time: r.start,
          end_time: r.end,
        })),
      ),
    )
  }
  const ids = old.map((o) => o.id)
  if (ids.length) check(await supabase.from('business_hours').delete().in('id', ids))
}

export async function listBlocks() {
  return check<BlockedSlot[]>(
    await supabase
      .from('blocked_slots')
      .select('*')
      .gte('ends_at', new Date().toISOString())
      .order('starts_at'),
  )
}

export async function addBlock(input: {
  staffId: string | null
  startsAt: string
  endsAt: string
  reason: string | null
}) {
  check(
    await supabase.from('blocked_slots').insert({
      staff_id: input.staffId,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      reason: input.reason,
    }),
  )
}

export async function deleteBlock(id: string) {
  check(await supabase.from('blocked_slots').delete().eq('id', id))
}

// ---------- Clientes ----------
export async function listClients() {
  return check<ClientRow[]>(
    await supabase
      .from('clients')
      .select('*, appointments(count)')
      .order('created_at', { ascending: false }),
  )
}

export async function updateClient(
  id: string,
  patch: { full_name: string; email: string | null; notes: string | null },
) {
  check(await supabase.from('clients').update(patch).eq('id', id))
}

export async function listClientAppointments(clientId: string) {
  return check<ClientAppointment[]>(
    await supabase
      .from('appointments')
      .select('id, starts_at, status, price, services(name), staff(name)')
      .eq('client_id', clientId)
      .order('starts_at', { ascending: false }),
  )
}

// ---------- Ajustes ----------
export async function saveSettings(patch: Partial<Omit<BusinessSettings, 'id'>>) {
  check(await supabase.from('business_settings').update(patch).eq('id', 1))
}

// ---------- Fotos ----------
async function resizeImage(file: File, maxSide: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo procesar la imagen.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen.'))),
      'image/jpeg',
      0.85,
    ),
  )
}

/** Reduce la foto (máx. 1200 px) y la sube al almacenamiento público. Devuelve su URL. */
export async function uploadImage(file: File, folder: string): Promise<string> {
  const blob = await resizeImage(file, 1200)
  const path = `${folder}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage
    .from('media')
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw error
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl
}
