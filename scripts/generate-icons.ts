// Genera los iconos de la app (PWA) con los colores del tema elegido en brand.config.ts.
// Si existe public/logo.png (cuadrado, de preferencia 512x512), se usa ese logo;
// si no, se dibuja un emblema de tijeras. Se ejecuta solo en "npm run dev" y "npm run build".
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { brand } from '../src/brand.config'
import { themes } from '../src/themes'

const theme = themes[brand.theme]
const toHex = (rgb: string) =>
  '#' + rgb.split(' ').map((n) => Number(n).toString(16).padStart(2, '0')).join('')
const bg = toHex(theme.colors.bg)
const fg = toHex(theme.colors.primary)

const root = process.cwd()
const outDir = join(root, 'public', 'icons')
const logoPath = join(root, 'public', 'logo.png')
mkdirSync(outDir, { recursive: true })

function emblem(scale: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${bg}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -243)" fill="none" stroke="${fg}" stroke-linecap="round" stroke-width="28">
    <line x1="178" y1="92" x2="318" y2="334"/>
    <line x1="334" y1="92" x2="194" y2="334"/>
    <circle cx="334" cy="364" r="34" stroke-width="20"/>
    <circle cx="178" cy="364" r="34" stroke-width="20"/>
  </g>
</svg>`
}

async function render(file: string, size: number, scale: number): Promise<void> {
  let img: sharp.Sharp
  if (existsSync(logoPath)) {
    const inner = Math.round(size * scale * 0.72)
    const logo = await sharp(logoPath).resize(inner, inner, { fit: 'inside' }).png().toBuffer()
    img = sharp({ create: { width: size, height: size, channels: 4, background: bg } }).composite([
      { input: logo, gravity: 'center' },
    ])
  } else {
    img = sharp(Buffer.from(emblem(scale))).resize(size, size)
  }
  await img.png().toFile(join(outDir, file))
}

await render('icon-192.png', 192, 0.85)
await render('icon-512.png', 512, 0.85)
await render('maskable-512.png', 512, 0.7) // más margen: Android recorta los bordes
await render('apple-touch-icon.png', 180, 0.8)
console.log(`Iconos generados (${existsSync(logoPath) ? 'logo.png' : 'emblema por defecto'}) en public/icons`)
