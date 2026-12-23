// =====================================================================
// IDENTIDAD DEL NEGOCIO — es el archivo que se edita para cada cliente.
// Los datos operativos (horarios, servicios, WhatsApp, dirección, reglas
// de cancelación) se administran desde el panel y viven en Supabase.
// =====================================================================
import type { ThemeName } from './themes'

export const brand = {
  name: 'Barbería Sr. Corte',
  tagline: 'Estilo y precisión en cada corte',
  about: 'Más de 10 años cuidando tu imagen. Reserva en segundos y llega sin esperas.',
  theme: 'barberia' as ThemeName, // 'barberia' | 'salon' | 'peluqueria'
  logoUrl: '', // vacío = se muestra el nombre en texto
  heroImageUrl: '', // imagen de portada (opcional)
  locale: 'es-BO',
  countryCode: '591', // prefijo que se agrega a teléfonos locales (Bolivia = 591)
  social: {
    instagram: '',
    facebook: '',
    tiktok: '',
  },
}

export type Brand = typeof brand
