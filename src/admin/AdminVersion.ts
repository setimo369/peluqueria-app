import { createContext, useContext } from 'react'

// Número que sube cada vez que cambian las citas en la base de datos (tiempo real).
// Las pantallas lo usan para recargar sus datos solas.
export const AdminVersionContext = createContext(0)

export function useAdminVersion(): number {
  return useContext(AdminVersionContext)
}
