// Genera los iconos de la app (PWA) con los colores del tema elegido en brand.config.ts.
// - App de clientes: fondo oscuro con emblema dorado.
// - App del administrador (/admin): colores invertidos, para distinguirla en la pantalla de inicio.
// También escribe public/admin.webmanifest (nombre, íconos y página de inicio del panel).
// Si existe public/logo.png (cuadrado, de preferencia 512x512), se usa ese logo;
// si no, se dibuja un emblema de tijeras. Se ejecuta solo en "npm run dev" y "npm run build".
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { brand } from '../src/brand.config'
import { themes } from '../src/themes'

const theme = themes[brand.theme]
const toHex = (rgb: string) =>
  '#' + rgb.split(' ').map((n) => Number(n).toString(16).padStart(2, '0')).join('')
const bg = toHex(theme.colors.bg)
const fg = toHex(theme.colors.primary)

interface Palette {
  background: string
  stroke: string
}
const customer: Palette = { background: bg, stroke: fg }
const admin: Palette = { background: fg, stroke: bg }

const root = process.cwd()
const publicDir = join(root, 'public')
const outDir = join(publicDir, 'icons')
const logoPath = join(publicDir, 'logo.png')
mkdirSync(outDir, { recursive: true })

function emblem(scale: number, p: Palette): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${p.background}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -243)" fill="none" stroke="${p.stroke}" stroke-linecap="round" stroke-width="28">
    <line x1="178" y1="92" x2="318" y2="334"/>
    <line x1="334" y1="92" x2="194" y2="334"/>
    <circle cx="334" cy="364" r="34" stroke-width="20"/>
    <circle cx="178" cy="364" r="34" stroke-width="20"/>
  </g>
</svg>`
}

async function render(file: string, size: number, scale: number, p: Palette): Promise<void> {
  let img: sharp.Sharp
  if (existsSync(logoPath)) {
    const inner = Math.round(size * scale * 0.72)
    const logo = await sharp(logoPath).resize(inner, inner, { fit: 'inside' }).png().toBuffer()
    img = sharp({ create: { width: size, height: size, channels: 4, background: p.background } }).composite([
      { input: logo, gravity: 'center' },
    ])
  } else {
    img = sharp(Buffer.from(emblem(scale, p))).resize(size, size)
  }
  await img.png().toFile(join(outDir, file))
}

// App de clientes
await render('icon-192.png', 192, 0.85, customer)
await render('icon-512.png', 512, 0.85, customer)
await render('maskable-512.png', 512, 0.7, customer) // más margen: Android recorta los bordes
await render('apple-touch-icon.png', 180, 0.8, customer)

// App del administrador
await render('admin-192.png', 192, 0.85, admin)
await render('admin-512.png', 512, 0.85, admin)
await render('admin-maskable-512.png', 512, 0.7, admin)
await render('admin-apple-touch-icon.png', 180, 0.8, admin)

// Nombre corto bajo el ícono (máx. ~12 caracteres): "Nemo Admin", "Demo Admin"…
const words = brand.name.trim().split(/\s+/)
const shortAdmin = [
  `${brand.name} Admin`,
  `${words[words.length - 1]} Admin`,
  'Admin',
].find((n) => n.length <= 12)!

const adminManifest = {
  id: '/admin',
  name: `${brand.name} Admin`,
  short_name: shortAdmin,
  description: `Panel administrativo de ${brand.name}`,
  lang: 'es',
  start_url: '/admin',
  scope: '/admin',
  display: 'standalone',
  orientation: 'portrait',
  background_color: theme.metaColor,
  theme_color: theme.metaColor,
  icons: [
    { src: '/icons/admin-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/admin-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icons/admin-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}
writeFileSync(join(publicDir, 'admin.webmanifest'), JSON.stringify(adminManifest, null, 2) + '\n')

console.log(
  `Iconos y manifiestos generados (${existsSync(logoPath) ? 'logo.png' : 'emblema por defecto'}) en public/`,
)
