import { IconoWhatsapp } from './Iconos'
import { useSesion } from '../lib/SesionContexto'
import { enlaceSoporte } from '../lib/soporte'

const mensajeSoporte = (nombre: string | null | undefined, optica: string | null | undefined): string => {
  const lineas = ['Hola, necesito ayuda con Enfoca.']
  if (nombre) lineas.push(`Usuario: ${nombre}.`)
  if (optica) lineas.push(`Óptica: ${optica}.`)
  return lineas.join(' ')
}

const BotonSoporte = () => {
  const { sesion } = useSesion()
  const enlace = enlaceSoporte(mensajeSoporte(sesion?.nombre, sesion?.opticaNombre))
  if (!enlace) return null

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
