import { IconoWhatsapp } from './Iconos'
import { useSesion } from '../lib/SesionContexto'

/**
 * Numero de soporte de Enfoca. Se configura con VITE_SOPORTE_WHATSAPP en
 * formato internacional sin signos (por ejemplo 56912345678). Si la variable
 * no esta definida el boton no se muestra: es preferible no ofrecer un canal
 * que no responde.
 */
const NUMERO_SOPORTE = (import.meta.env.VITE_SOPORTE_WHATSAPP ?? '').replace(/\D/g, '')

const mensajeSoporte = (nombre: string | null | undefined, optica: string | null | undefined): string => {
  const lineas = ['Hola, necesito ayuda con Enfoca.']
  if (nombre) lineas.push(`Usuario: ${nombre}.`)
  if (optica) lineas.push(`Óptica: ${optica}.`)
  return lineas.join(' ')
}

const BotonSoporte = () => {
  const { sesion } = useSesion()
  if (NUMERO_SOPORTE.length < 8) return null

  const enlace = `https://wa.me/${NUMERO_SOPORTE}?text=${encodeURIComponent(
    mensajeSoporte(sesion?.nombre, sesion?.opticaNombre),
  )}`

  return (
    <a
      href={enlace}
      target="_blank"
      rel="noopener noreferrer"
      className="no-imprimir fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/20 transition hover:bg-[#1eb955] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
      aria-label="Escribir al soporte por WhatsApp"
      title="Escribir al soporte por WhatsApp"
    >
      <IconoWhatsapp className="h-5 w-5 shrink-0" />
      <span className="hidden sm:inline">Soporte</span>
    </a>
  )
}

export default BotonSoporte
