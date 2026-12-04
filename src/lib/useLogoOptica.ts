import { useSesion } from './SesionContexto'
import { urlLogoOptica } from '../services/apiClientes'

/**
 * URL del logo de la optica activa, o null si la optica no cargo uno.
 * El hash forma parte de la URL para que el navegador recargue la imagen
 * cuando el logo cambia.
 */
export const useLogoOptica = (): string | null => {
  const { sesion } = useSesion()
  if (!sesion?.opticaId || !sesion.opticaLogoHash) return null
  return urlLogoOptica(sesion.opticaId, sesion.opticaLogoHash)
}
