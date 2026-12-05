import { solicitar, solicitarLista } from './clienteHttp'

export interface HorarioProfesional {
  diaSemana: number
  inicio: string
  fin: string
}

export interface Profesional {
  id: number
  nombre: string
  duracionMinutos: number
  activo: boolean
  /** Usuario que atiende con este profesional. null = profesional externo. */
  usuarioId: number | null
  horarios: HorarioProfesional[]
}

/** El vinculo con el usuario lo administra la pantalla de Usuarios, no esta. */
export type DatosProfesional = Omit<Profesional, 'id' | 'usuarioId'>

export interface ProfesionalPublico {
  id: number
  nombre: string
  duracionMinutos: number
}

export interface ReservaPublica {
  opticaId: number
  nombre: string
  colorMarca: string
  logoHash: string | null
  profesionales: ProfesionalPublico[]
}

export const listarProfesionales = (opticaId?: number) =>
  solicitarLista<Profesional>('/api/agenda/profesionales', opticaId ? { opticaId } : undefined)

export const obtenerEnlaceAgenda = () =>
  solicitar<{ slug: string }>('/api/agenda/enlace')

export const guardarProfesional = (datos: DatosProfesional, id?: number) =>
  solicitar<Profesional>(id === undefined ? '/api/agenda/profesionales' : `/api/agenda/profesionales/${id}`, undefined, {
    metodo: id === undefined ? 'POST' : 'PUT',
    cuerpo: datos,
  })

export interface ResultadoEliminacion {
  eliminado: boolean
  mensaje: string
}

/** Elimina el profesional completo, o solo su horario si tiene historial clinico. */
export const limpiarHorarioProfesional = (id: number) =>
  solicitar<ResultadoEliminacion>(`/api/agenda/profesionales/${id}/horario`, undefined, {
    metodo: 'DELETE',
  })

export const disponibilidad = (profesionalId: number, fecha: string, slug?: string) =>
  solicitarLista<string>(
    slug === undefined
      ? '/api/agenda/disponibilidad'
      : `/api/publico/opticas/${encodeURIComponent(slug)}/disponibilidad`,
    { profesionalId, fecha },
    { autenticado: slug === undefined },
  )

export const obtenerReservaPublica = (slug: string) =>
  solicitar<ReservaPublica>(`/api/publico/opticas/${encodeURIComponent(slug)}/reserva`, undefined, {
    autenticado: false,
  })

export const crearReservaPublica = (slug: string, datos: {
  profesionalId: number
  fecha: string
  hora: string
  pacienteNombre: string
  pacienteRut?: string
  pacienteTelefono: string
}) => solicitar<{ inicio: string; fin: string; profesionalNombre: string }>(
  `/api/publico/opticas/${encodeURIComponent(slug)}/reservas`,
  undefined,
  { metodo: 'POST', cuerpo: datos, autenticado: false },
)
