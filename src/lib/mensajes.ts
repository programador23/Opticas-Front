import { formatoFecha } from './formato'
import type { Cita } from './tipos'

const horaDe = (valor: string) => valor.slice(11, 16)

/**
 * Mensaje de WhatsApp segun el estado de la cita.
 * Devuelve null cuando no corresponde enviar nada (cita cancelada).
 */
export const mensajeWhatsappCita = (cita: Cita, opticaNombre: string): string | null => {
  const empresa = opticaNombre.trim() || 'nuestra óptica'
  const fecha = formatoFecha(cita.inicio)
  const hora = horaDe(cita.inicio)

  switch (cita.estado) {
    case 'AGENDADA':
      return `Hola ${cita.pacienteNombre}, le recordamos su hora del ${fecha} a las ${hora} con ${cita.profesionalNombre} en ${empresa}. Por favor confirme su asistencia.`

    case 'CONFIRMADA':
      return `Hola ${cita.pacienteNombre}, su hora del ${fecha} a las ${hora} con ${cita.profesionalNombre} en ${empresa} está confirmada. Le esperamos.`

    case 'ATENDIDA':
      return (
        `Hola ${cita.pacienteNombre}, gracias por visitarnos en ${empresa}. ` +
        `Ya contamos con el resultado de su examen visual y podemos confeccionar sus lentes a medida. ` +
        `Escríbanos por este mismo medio para coordinar el armazón y los cristales que mejor se adapten a su receta. ` +
        `¡Le esperamos!`
      )

    case 'NO_ASISTIO':
      return `Hola ${cita.pacienteNombre}, notamos que no pudo asistir a su hora del ${fecha} a las ${hora} en ${empresa}. Escríbanos para reagendar sin costo cuando le acomode.`

    case 'CANCELADA':
      return null

    default:
      return null
  }
}
