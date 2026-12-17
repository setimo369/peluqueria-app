// Guarda en el dispositivo los enlaces de las citas del cliente (sin cuentas ni contraseñas).
const KEY = 'mis-citas-v1'

export function getMyTokens(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    const arr: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((t): t is string => typeof t === 'string') : []
  } catch {
    return []
  }
}

export function saveToken(token: string): void {
  try {
    const tokens = getMyTokens().filter((t) => t !== token)
    tokens.unshift(token)
    localStorage.setItem(KEY, JSON.stringify(tokens.slice(0, 20)))
  } catch {
    // almacenamiento no disponible: la cita igual queda guardada en el sistema
  }
}
