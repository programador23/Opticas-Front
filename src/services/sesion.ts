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
  if (!token || !sesion) return
  localStorage.setItem(CLAVE_TOKEN, token)
  localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion))
}

export const leerToken = (): string | null => {
  const token = localStorage.getItem(CLAVE_TOKEN)
  return token && token !== 'undefined' ? token : null
}

export const leerSesion = (): SesionGuardada | null => {
  const crudo = localStorage.getItem(CLAVE_SESION)
  if (!crudo || crudo === 'undefined') return null
  try {
    const sesion = JSON.parse(crudo) as SesionGuardada
    return sesion && typeof sesion === 'object' && sesion.usuarioId != null ? sesion : null
  } catch {
    return null
  }
}

export const limpiarSesion = (): void => {
  localStorage.removeItem(CLAVE_TOKEN)
  localStorage.removeItem(CLAVE_SESION)
}
