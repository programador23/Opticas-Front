const CLAVE_TOKEN = 'optica.token'
const CLAVE_SESION = 'optica.sesion'

export interface SesionGuardada {
  usuarioId: number
  nombre: string
  email: string
  rol: string
  opticaId: number | null
  opticaNombre: string | null
}

export const guardarSesion = (token: string, sesion: SesionGuardada): void => {
  localStorage.setItem(CLAVE_TOKEN, token)
  localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion))
}

export const leerToken = (): string | null => localStorage.getItem(CLAVE_TOKEN)

export const leerSesion = (): SesionGuardada | null => {
  const crudo = localStorage.getItem(CLAVE_SESION)
  if (!crudo) return null
  try {
    return JSON.parse(crudo) as SesionGuardada
  } catch {
    return null
  }
}

export const limpiarSesion = (): void => {
  localStorage.removeItem(CLAVE_TOKEN)
  localStorage.removeItem(CLAVE_SESION)
}
