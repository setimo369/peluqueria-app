// Los colores salen de variables CSS que define el tema elegido en brand.config.ts
const c = (name) => `rgb(var(--c-${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: c('bg'),
        surface: c('surface'),
        ink: c('text'),
        muted: c('muted'),
        primary: c('primary'),
        'primary-ink': c('primary-text'),
        accent: c('accent'),
        line: c('border'),
      },
      fontFamily: {
        display: ['var(--font-display)', 'serif'],
        body: ['var(--font-body)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        brand: 'var(--radius)',
      },
    },
  },
  plugins: [],
}
