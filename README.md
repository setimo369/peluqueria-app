# App de reservas (peluquería / barbería / salón)

## Puesta en marcha
1. En Supabase ejecuta `sql/01_schema.sql` y luego `sql/02_seed_demo.sql`.
2. Copia `.env.example` a `.env` y completa la URL y la anon key de tu proyecto.
3. `npm install` y luego `npm run dev`.

## Crear una app para otro negocio
1. Proyecto nuevo en Supabase y ejecutar los dos SQL (cambia los datos del seed).
2. Editar **solo** `src/brand.config.ts`: nombre, eslogan, logo, tema y textos.
3. Elegir tema: `barberia`, `salon` o `peluqueria` (se definen en `src/themes.ts`).
4. Configurar `.env` y desplegar.

## Panel administrativo (/admin)
1. En Supabase > Authentication > Users crea el usuario del dueño (marca "Auto Confirm User").
2. Ejecuta en el SQL Editor (con su correo):
   `insert into public.admin_users (user_id) select id from auth.users where email = 'dueno@ejemplo.com';`
3. Entra a `tu-sitio/admin`. Citas, servicios, equipo, horarios, bloqueos, clientes y ajustes.
4. Las reservas nuevas avisan en tiempo real (sonido + aviso) mientras el panel esté abierto.
   Pulsa "Activar avisos" para recibir también la notificación del navegador.

## App instalable (PWA)
La app se instala en Android, iPhone, Windows y Mac desde el botón «Instalar app».
- Los iconos se generan solos con los colores del tema (`npm run icons`). Para usar el
  logo del negocio, guarda un `logo.png` cuadrado (512x512) en `public/` y vuelve a compilar.
- El nombre y el color de la app instalada salen de `src/brand.config.ts`.
- El instalador nativo solo aparece con HTTPS (Vercel lo da) o en localhost con
  `npm run build` y `npm run preview`. En iPhone se instala manualmente desde Safari
  (Compartir > Agregar a pantalla de inicio); el botón muestra los pasos.

## Despliegue (Vercel)
Sube el repositorio a GitHub, impórtalo en Vercel y agrega las dos variables
de entorno (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). `vercel.json` ya
incluye la regla para que las rutas funcionen.
