// Todas las horas se muestran en la zona horaria del negocio, no del dispositivo.

export function formatDate(iso: string, tz: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(iso))
}

export function formatTime(iso: string, tz: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso))
}

/** Fecha de hoy en la zona del negocio, formato YYYY-MM-DD */
export function todayInTz(tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date())
}

/** Suma días a una fecha YYYY-MM-DD */
export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

export function formatMoney(value: number, symbol: string, locale = 'es-BO'): string {
  const hasDecimals = Math.round(value * 100) % 100 !== 0
  return `${symbol} ${value.toLocaleString(locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`
}

/** Enlace de WhatsApp con mensaje prellenado. phone: solo dígitos con código de país */
export function whatsappLink(phone: string, message = ''): string {
  const digits = phone.replace(/\D/g, '')
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Día de la semana (0 = domingo) de una fecha YYYY-MM-DD */
export function weekdayOf(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** Diferencia en días entre dos fechas YYYY-MM-DD */
export function diffDays(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number)
  const [y2, m2, d2] = to.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

/** Formatea una fecha YYYY-MM-DD sin que la zona horaria del dispositivo la desplace */
export function formatYmd(ymd: string, locale: string, opts: Intl.DateTimeFormatOptions): string {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}
