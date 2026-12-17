// Colores en formato "R G B" para poder usar opacidad (bg-primary/20, etc.)
export type ThemeName = 'barberia' | 'salon' | 'peluqueria'

export interface Theme {
  label: string
  fontDisplay: string
  fontBody: string
  googleFonts: string
  radius: string
  metaColor: string
  colors: {
    bg: string
    surface: string
    text: string
    muted: string
    primary: string
    primaryText: string
    accent: string
    border: string
  }
}

export const themes: Record<ThemeName, Theme> = {
  barberia: {
    label: 'Barbería (oscuro y dorado)',
    fontDisplay: "'Oswald', sans-serif",
    fontBody: "'Inter', sans-serif",
    googleFonts: 'family=Oswald:wght@500;700&family=Inter:wght@400;500;600',
    radius: '0.375rem',
    metaColor: '#111114',
    colors: {
      bg: '17 17 20',
      surface: '28 28 33',
      text: '245 245 240',
      muted: '161 161 170',
      primary: '201 162 39',
      primaryText: '17 17 20',
      accent: '180 83 9',
      border: '63 63 70',
    },
  },
  salon: {
    label: 'Salón de belleza (elegante y suave)',
    fontDisplay: "'Cormorant Garamond', serif",
    fontBody: "'Jost', sans-serif",
    googleFonts: 'family=Cormorant+Garamond:wght@500;700&family=Jost:wght@400;500;600',
    radius: '1rem',
    metaColor: '#fdf7f8',
    colors: {
      bg: '253 247 248',
      surface: '255 255 255',
      text: '63 29 46',
      muted: '128 98 112',
      primary: '190 70 120',
      primaryText: '255 255 255',
      accent: '217 168 90',
      border: '240 220 228',
    },
  },
  peluqueria: {
    label: 'Peluquería (moderno y neutro)',
    fontDisplay: "'Poppins', sans-serif",
    fontBody: "'Inter', sans-serif",
    googleFonts: 'family=Poppins:wght@500;700&family=Inter:wght@400;500;600',
    radius: '0.75rem',
    metaColor: '#f8fafc',
    colors: {
      bg: '248 250 252',
      surface: '255 255 255',
      text: '15 23 42',
      muted: '100 116 139',
      primary: '13 148 136',
      primaryText: '255 255 255',
      accent: '245 158 11',
      border: '226 232 240',
    },
  },
}

export function applyTheme(name: ThemeName): void {
  const t = themes[name] ?? themes.barberia
  const root = document.documentElement
  root.style.setProperty('--c-bg', t.colors.bg)
  root.style.setProperty('--c-surface', t.colors.surface)
  root.style.setProperty('--c-text', t.colors.text)
  root.style.setProperty('--c-muted', t.colors.muted)
  root.style.setProperty('--c-primary', t.colors.primary)
  root.style.setProperty('--c-primary-text', t.colors.primaryText)
  root.style.setProperty('--c-accent', t.colors.accent)
  root.style.setProperty('--c-border', t.colors.border)
  root.style.setProperty('--font-display', t.fontDisplay)
  root.style.setProperty('--font-body', t.fontBody)
  root.style.setProperty('--radius', t.radius)

  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?${t.googleFonts}&display=swap`
  document.head.appendChild(link)

  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.metaColor)
}
