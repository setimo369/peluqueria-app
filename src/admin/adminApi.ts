import { check, DEFAULT_BUSINESS_ID, getSlugFromPath } from '../lib/api'
import { supabase } from '../lib/supabase'
import type {
  AdminAppointment,
  AppointmentStatus,
  BlockedSlot,
  Business,
  BusinessHour,
  BusinessRubro,
  BusinessSettings,
  Client,
  ClientAppointment,
  ClientRow,
  Service,
  Staff,
  StaffService,
} from '../lib/types'

export function adminError(e: unknown): string {
  const err = e as { code?: string; message?: string } | null
  if (err?.code === '23P01') return 'Ese horario choca con otra cita de ese profesional.'
  if (err?.code === '23503')
    return 'No se puede eliminar porque tiene citas o datos asociados. Mejor desactívalo.'
  if (err?.code === '23505') return 'Ya existe un registro con esos datos.'
  if (err?.message) return err.message
  return 'Ocurrió un error inesperado.'
}

export const ownInserts = new Set<string>()

/** Obtiene el business_id activo según la ruta /:slug/admin o el perfil del administrador logueado */
export async function getActiveBusinessId(): Promise<string> {
  const slug = getSlugFromPath()
  if (slug) {
    const biz = check<{ id: string }>(
      await supabase.from('businesses').select('id').eq('slug', slug).single(),
    )
    return biz.id
  }
  const { data } = await supabase.auth.getUser()
  if (data.user) {
    const { data: adminRow } = await supabase
      .from('admin_users')
      .select('business_id')
      .eq('user_id', data.user.id)
      .maybeSingle()
    if (adminRow?.business_id) return adminRow.business_id
  }
  return DEFAULT_BUSINESS_ID
}

// ---------- SuperAdmin SETII (Gestión de todos los negocios) ----------
export type BusinessPlan = 'mensual' | 'semestral' | 'anual'

export interface TenantOverview extends Business {
  plan?: BusinessPlan
  business_settings: { business_name: string }[] | { business_name: string } | null
}

export async function listAllTenants(): Promise<TenantOverview[]> {
  return check<TenantOverview[]>(
    await supabase
      .from('businesses')
      .select('*, business_settings(business_name)')
      .order('created_at', { ascending: false }),
  )
}

export async function createTenantBusiness(input: {
  slug: string
  businessName: string
  rubro: BusinessRubro
  plan?: BusinessPlan
  ownerEmail?: string
}): Promise<string> {
  const newId = check<string>(
    await supabase.rpc('create_tenant_business', {
      p_slug: input.slug,
      p_business_name: input.businessName,
      p_rubro: input.rubro,
      p_owner_email: input.ownerEmail || null,
    }),
  )
  if (input.plan && input.plan !== 'mensual') {
    await supabase.from('businesses').update({ plan: input.plan }).eq('id', newId)
  }
  return newId
}

export async function updateTenantPlan(id: string, plan: BusinessPlan) {
  check(await supabase.from('businesses').update({ plan }).eq('id', id))
}

export async function toggleTenantActive(id: string, active: boolean) {
  check(await supabase.from('businesses').update({ active }).eq('id', id))
}

// ---------- Citas ----------
const APPT_SELECT = '*, clients(full_name, phone, email), services(name), staff(name)'

export async function listAppointmentsBetween(fromIso: string, toIso: string) {
  const bizId = await getActiveBusinessId()
  return check<AdminAppointment[]>(
    await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .eq('business_id', bizId)
      .gte('starts_at', fromIso)
      .lt('starts_at', toIso)
      .order('starts_at'),
  )
}

export async function listPendingAppointments() {
  const bizId = await getActiveBusinessId()
  return check<AdminAppointment[]>(
    await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .eq('business_id', bizId)
      .eq('status', 'pending')
      .gte('ends_at', new Date().toISOString())
      .order('starts_at'),
  )
}

export async function listUpcomingActive(hours: number) {
  const bizId = await getActiveBusinessId()
  const now = Date.now()
  return check<AdminAppointment[]>(
    await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .eq('business_id', bizId)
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
  const bizId = await getActiveBusinessId()
  const { count, error } = await supabase
    .from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('business_id', bizId)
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
  const bizId = await getActiveBusinessId()
  const client = check<Client>(
    await supabase
      .from('clients')
      .upsert(
        {
          business_id: bizId,
          full_name: input.fullName,
          phone: input.phone,
          ...(input.email ? { email: input.email } : {}),
        },
        { onConflict: 'business_id,phone' },
      )
      .select()
      .single(),
  )
  const appt = check<{ id: string }>(
    await supabase
      .from('appointments')
      .insert({
        business_id: bizId,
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
  const bizId = await getActiveBusinessId()
  return check<Service[]>(
    await supabase
      .from('services')
      .select('*')
      .eq('business_id', bizId)
      .order('sort_order')
      .order('name'),
  )
}

export async function listAllStaffServices() {
  const bizId = await getActiveBusinessId()
  const staffRows = check<{ id: string }[]>(
    await supabase.from('staff').select('id').eq('business_id', bizId),
  )
  if (staffRows.length === 0) return []
  return check<StaffService[]>(
    await supabase
      .from('staff_services')
      .select('*')
      .in(
        'staff_id',
        staffRows.map((s) => s.id),
      ),
  )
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
  const bizId = await getActiveBusinessId()
  const { id, ...fields } = input
  let serviceId = id
  if (id) {
    check(await supabase.from('services').update(fields).eq('id', id))
  } else {
    serviceId = check<{ id: string }>(
      await supabase
        .from('services')
        .insert({ ...fields, business_id: bizId })
        .select('id')
        .single(),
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
  const bizId = await getActiveBusinessId()
  return check<Staff[]>(
    await supabase
      .from('staff')
      .select('*')
      .eq('business_id', bizId)
      .order('sort_order')
      .order('name'),
  )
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
  const bizId = await getActiveBusinessId()
  const { id, ...fields } = input
  let staffId = id
  if (id) {
    check(await supabase.from('staff').update(fields).eq('id', id))
  } else {
    staffId = check<{ id: string }>(
      await supabase
        .from('staff')
        .insert({ ...fields, business_id: bizId })
        .select('id')
        .single(),
    ).id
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
            business_id: bizId,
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
  const bizId = await getActiveBusinessId()
  return check<BusinessHour[]>(
    await supabase
      .from('business_hours')
      .select('*')
      .eq('business_id', bizId)
      .order('weekday')
      .order('start_time'),
  )
}

export async function replaceHours(
  staffId: string,
  ranges: { weekday: number; start: string; end: string }[],
) {
  const bizId = await getActiveBusinessId()
  const old = check<{ id: string }[]>(
    await supabase.from('business_hours').select('id').eq('staff_id', staffId),
  )
  if (ranges.length) {
    check(
      await supabase.from('business_hours').insert(
        ranges.map((r) => ({
          business_id: bizId,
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
  const bizId = await getActiveBusinessId()
  return check<BlockedSlot[]>(
    await supabase
      .from('blocked_slots')
      .select('*')
      .eq('business_id', bizId)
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
  const bizId = await getActiveBusinessId()
  check(
    await supabase.from('blocked_slots').insert({
      business_id: bizId,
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
  const bizId = await getActiveBusinessId()
  return check<ClientRow[]>(
    await supabase
      .from('clients')
      .select('*, appointments(count)')
      .eq('business_id', bizId)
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
export async function saveSettings(patch: Partial<Omit<BusinessSettings, 'id' | 'business_id'>>) {
  const bizId = await getActiveBusinessId()
  check(await supabase.from('business_settings').update(patch).eq('business_id', bizId))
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

export async function uploadImage(file: File, folder: string): Promise<string> {
  const bizId = await getActiveBusinessId()
  const blob = await resizeImage(file, 1200)
  const path = `${bizId}/${folder}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage
    .from('media')
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw error
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl
}
