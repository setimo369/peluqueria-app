// Guarda en el dispositivo los enlaces de las citas del cliente aislados por negocio.
function getKey(): string {
  const slug = window.location.pathname.split('/')[1] || 'default'
  return `mis-citas-v1-${slug}`
}

export function getMyTokens(): string[] {
  try {
    const raw = localStorage.getItem(getKey())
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
    localStorage.setItem(getKey(), JSON.stringify(tokens.slice(0, 20)))
  } catch {
    // almacenamiento no disponible: la cita igual queda guardada en el sistema
  }
}
