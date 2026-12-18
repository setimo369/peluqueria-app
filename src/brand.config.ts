// =====================================================================
// IDENTIDAD DEL NEGOCIO â€” es el archivo que se edita para cada cliente.
// Los datos operativos (horarios, servicios, WhatsApp, direcciÃ³n, reglas
// de cancelaciÃ³n) se administran desde el panel y viven en Supabase.
// =====================================================================
import type { ThemeName } from './themes'

export const brand = {
  name: 'BarberÃ­a Demo',
  tagline: 'Estilo y precisiÃ³n en cada corte',
  about: 'MÃ¡s de 10 aÃ±os cuidando tu imagen. Reserva en segundos y llega sin esperas.',
  theme: 'barberia' as ThemeName, // 'barberia' | 'salon' | 'peluqueria'
  logoUrl: '', // vacÃ­o = se muestra el nombre en texto
  heroImageUrl: '', // imagen de portada (opcional)
  locale: 'es-BO',
  countryCode: '591', // prefijo que se agrega a telÃ©fonos locales (Bolivia = 591)
  social: {
    instagram: '',
    facebook: '',
    tiktok: '',
  },
}

export type Brand = typeof brand
