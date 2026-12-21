$ErrorActionPreference = "Stop"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

function Preguntar($texto, $defecto = "") {
    if ($defecto -ne "") {
        $resp = Read-Host "$texto [$defecto]"
        if ([string]::IsNullOrWhiteSpace($resp)) { return $defecto }
        return $resp.Trim()
    } else {
        do {
            $resp = Read-Host "$texto"
        } while ([string]::IsNullOrWhiteSpace($resp))
        return $resp.Trim()
    }
}

Clear-Host
Write-Host "==========================================================" -ForegroundColor Yellow
Write-Host "   ASISTENTE DE CLONACION - APP DE RESERVAS (SANTA CRUZ)  " -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Yellow
Write-Host "Presiona ENTER para aceptar el valor entre [corchetes].`n" -ForegroundColor Gray

$carpeta     = Preguntar "1. Nombre de la carpeta nueva en D:\SETII (ej. barberia-carlos)"
$nombre      = Preguntar "2. Nombre del negocio (ej. Barberia Carlos)"
$eslogan     = Preguntar "3. Eslogan corto" "Estilo y precision en cada corte"
$descripcion = Preguntar "4. Descripcion breve" "Cuidando tu imagen. Reserva en segundos y llega sin esperas."
$temaRaw = (Preguntar "5. Tema visual (barberia / salon / peluqueria)" "barberia").ToLower(); $tema = if ($temaRaw -match "salon") { "salon" } elseif ($temaRaw -match "pelu") { "peluqueria" } else { "barberia" }
$multiStaff  = Preguntar "6. Tiene varios barberos o estilistas? (si / no)" "no"
$whatsapp    = Preguntar "7. WhatsApp del negocio (591 y numero, sin simbolos)" "59170000000"
$direccion   = Preguntar "8. Direccion del local" "Santa Cruz de la Sierra, Bolivia"
$latitud     = Preguntar "9. Latitud en Google Maps" "-17.7833"
$longitud    = Preguntar "10. Longitud en Google Maps" "-63.1821"
$correoAdmin = Preguntar "11. Correo del dueno (para darle acceso Admin)"
$supaUrl     = Preguntar "12. VITE_SUPABASE_URL del nuevo proyecto"
$supaKey     = Preguntar "13. VITE_SUPABASE_ANON_KEY del nuevo proyecto"

$multiBool = if ($multiStaff -match "^(s|si|true)$") { "true" } else { "false" }
$destino = Join-Path "D:\SETII" $carpeta

if (Test-Path $destino) {
    Write-Host "`nERROR: La carpeta $destino ya existe. Elige otro nombre." -ForegroundColor Red
    exit 1
}

Write-Host "`n[1/5] Copiando plantilla limpia a $destino..." -ForegroundColor Cyan
New-Item -ItemType Directory -Path $destino | Out-Null

$excluir = @("node_modules", "dist", ".git", ".env", ".env.local", "clonar-colega.ps1", "logo-colega.png")
Get-ChildItem -Path . -Force | Where-Object { $excluir -notcontains $_.Name } | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination $destino -Recurse -Force
}

if (Test-Path "logo-colega.png") {
    Copy-Item -Path "logo-colega.png" -Destination (Join-Path $destino "public\logo.png") -Force
    Write-Host "      -> Logo personalizado (logo-colega.png) copiado a public\logo.png" -ForegroundColor Green
}

Write-Host "[2/5] Configurando src\brand.config.ts..." -ForegroundColor Cyan
$nomEsc = $nombre -replace "'", "\'"
$eslEsc = $eslogan -replace "'", "\'"
$desEsc = $descripcion -replace "'", "\'"

$brandLines = @(
    "import type { ThemeName } from './themes'",
    "",
    "export const brand = {",
    "  name: '$nomEsc',",
    "  tagline: '$eslEsc',",
    "  about: '$desEsc',",
    "  theme: '$tema' as ThemeName,",
    "  logoUrl: '',",
    "  heroImageUrl: '',",
    "  locale: 'es-BO',",
    "  countryCode: '591',",
    "  social: {",
    "    instagram: '',",
    "    facebook: '',",
    "    tiktok: '',",
    "  },",
    "}",
    "",
    "export type Brand = typeof brand"
)
[System.IO.File]::WriteAllText((Join-Path $destino "src\brand.config.ts"), ($brandLines -join "`r`n"), $utf8NoBom)

Write-Host "[3/5] Actualizando sql\02_seed_demo.sql..." -ForegroundColor Cyan
$seedPath = Join-Path $destino "sql\02_seed_demo.sql"
$seedTxt = [System.IO.File]::ReadAllText($seedPath, $utf8NoBom)

$nombreSql = $nombre -replace "'", "''"
$dirSql    = $direccion -replace "'", "''"
$mapsUrl   = (@('https:/', 'https://google.com') -join '/') + "/?q=$latitud,$longitud"

$seedTxt = $seedTxt -replace "business_name\s*=\s*'[^']*'", "business_name         = '$nombreSql'"
$seedTxt = $seedTxt -replace "multi_staff\s*=\s*(true|false)", "multi_staff           = $multiBool"
$seedTxt = $seedTxt -replace "whatsapp\s*=\s*'[^']*'", "whatsapp              = '$whatsapp'"
$seedTxt = $seedTxt -replace "address\s*=\s*'[^']*'", "address               = '$dirSql'"
$seedTxt = $seedTxt -replace "maps_url\s*=\s*'[^']*'", "maps_url              = '$mapsUrl'"
$seedTxt = $seedTxt -replace "latitude\s*=\s*-?\d+(\.\d+)?", "latitude              = $latitud"
$seedTxt = $seedTxt -replace "longitude\s*=\s*-?\d+(\.\d+)?", "longitude             = $longitud"

$adminBlock = @(
    "",
    "-- Administrador asignado automaticamente",
    "insert into public.admin_users (user_id)",
    "select id from auth.users where email = '$correoAdmin'",
    "on conflict (user_id) do nothing;"
) -join "`r`n"

$seedTxt = $seedTxt + $adminBlock
[System.IO.File]::WriteAllText($seedPath, $seedTxt, $utf8NoBom)

Write-Host "[4/5] Creando archivo .env..." -ForegroundColor Cyan
$envLines = @(
    "VITE_SUPABASE_URL=$supaUrl",
    "VITE_SUPABASE_ANON_KEY=$supaKey"
) -join "`r`n"
[System.IO.File]::WriteAllText((Join-Path $destino ".env"), $envLines, $utf8NoBom)

Write-Host "[5/5] Copiando SQL completo al portapapeles..." -ForegroundColor Cyan
$schemaTxt = [System.IO.File]::ReadAllText((Join-Path $destino "sql\01_schema.sql"), $utf8NoBom)
$sqlCompleto = $schemaTxt + "`r`n`r`n" + $seedTxt
$sqlCompleto | Set-Clipboard

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host "   PROYECTO CLONADO CON EXITO EN: $destino" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "`nSIGUIENTES PASOS:" -ForegroundColor Yellow
Write-Host "1. En el Supabase del cliente -> Authentication -> Users -> Add user:"
Write-Host "   Crea '$correoAdmin' (marca 'Auto Confirm User')."
Write-Host "2. Ve a SQL Editor -> New query -> presiona Ctrl + V y dale a RUN"
Write-Host "   (El SQL completo ya esta en tu portapapeles)."
Write-Host "3. Abre la nueva carpeta y compila:"
Write-Host "   cd $destino" -ForegroundColor Cyan
Write-Host "   npm install --maxsockets=3" -ForegroundColor Cyan
Write-Host "   npm run build" -ForegroundColor Cyan
Write-Host "4. Sube a un repo nuevo en GitHub y despliega en Vercel con las 2 variables del .env.`n"
