import { solicitar, solicitarFormulario, solicitarLista } from './clienteHttp'
import type {
  CicloSuscripcion,
  Plan,
  PlanHistorial,
  Promocion,
  RegistroCreado,
  SolicitudPlan,
  SolicitudPromocion,
  SolicitudRegistro,
  Suscripcion,
} from '../lib/tipos'

/** Catalogo publico de planes. No requiere sesion. */
export const listarPlanes = () =>
  solicitarLista<Plan>('/api/publico/planes', undefined, { autenticado: false })

/** Registro publico de una optica con su administrador. */
export const registrarOptica = (datos: SolicitudRegistro) =>
  solicitar<RegistroCreado>('/api/publico/registro', undefined, {
    metodo: 'POST',
    cuerpo: datos,
    autenticado: false,
  })

/**
 * Registro publico con logo. Va en multipart porque el archivo no cabe en
 * JSON; el resto de los datos viaja como una parte JSON llamada "datos".
 */
export const registrarOpticaConLogo = (datos: SolicitudRegistro, logo: File | null) => {
  const formulario = new FormData()
  formulario.append('datos', new Blob([JSON.stringify(datos)], { type: 'application/json' }))
  if (logo) formulario.append('logo', logo)
  return solicitarFormulario<RegistroCreado>('/api/publico/registro-con-logo', formulario, {
    autenticado: false,
  })
}

/** Estado de la suscripcion de la optica activa. */
export const obtenerSuscripcion = () => solicitar<Suscripcion>('/api/suscripcion')

/**
 * El master activa o renueva el cobro de una optica. En planes permanentes
 * el ciclo se puede omitir: el backend lo deduce del plan.
 */
export const activarSuscripcion = (
  opticaId: number,
  planCodigo: string,
  ciclo?: CicloSuscripcion,
) =>
  solicitar<Suscripcion>(`/api/opticas/${opticaId}/suscripcion`, undefined, {
    metodo: 'POST',
    cuerpo: ciclo ? { planCodigo, ciclo } : { planCodigo },
  })

/** Catalogo completo de planes, incluidos los inactivos. Solo master. */
export const listarPlanesAdmin = () => solicitarLista<Plan>('/api/planes')

/** Alta de un plan comercial. Solo master. */
export const crearPlan = (datos: SolicitudPlan) =>
  solicitar<Plan>('/api/planes', undefined, { metodo: 'POST', cuerpo: datos })

/** Edicion de un plan comercial. Solo master. */
export const actualizarPlan = (id: number, datos: SolicitudPlan) =>
  solicitar<Plan>(`/api/planes/${id}`, undefined, { metodo: 'PUT', cuerpo: datos })

/** Desactiva un plan sin borrarlo. Solo master. */
export const desactivarPlan = (id: number) =>
  solicitar<Plan>(`/api/planes/${id}`, undefined, { metodo: 'DELETE' })

/** Historial de cambios de un plan. Solo master. */
export const historialPlan = (id: number) =>
  solicitarLista<PlanHistorial>(`/api/planes/${id}/historial`)

/** Promociones registradas. Solo master. */
export const listarPromociones = () => solicitarLista<Promocion>('/api/promociones')

/** Alta de una promocion. Solo master. */
export const crearPromocion = (datos: SolicitudPromocion) =>
  solicitar<Promocion>('/api/promociones', undefined, { metodo: 'POST', cuerpo: datos })

/** Edicion de una promocion. Solo master. */
export const actualizarPromocion = (id: number, datos: SolicitudPromocion) =>
  solicitar<Promocion>(`/api/promociones/${id}`, undefined, { metodo: 'PUT', cuerpo: datos })

/** Desactiva una promocion sin borrarla. Solo master. */
export const desactivarPromocion = (id: number) =>
  solicitar<Promocion>(`/api/promociones/${id}`, undefined, { metodo: 'DELETE' })

/** Todas las suscripciones, con filtros opcionales. Solo master. */
export const listarSuscripciones = (filtros?: { estado?: string; opticaId?: number }) =>
  solicitarLista<Suscripcion>('/api/suscripciones', filtros)

/** Cancela la suscripcion vigente de una optica. Solo master. */
export const cancelarSuscripcion = (opticaId: number) =>
  solicitar<Suscripcion>(`/api/opticas/${opticaId}/suscripcion/cancelar`, undefined, {
    metodo: 'POST',
  })

/** Extiende la suscripcion vigente de una optica. Solo master. */
export const extenderSuscripcion = (opticaId: number, dias: number) =>
  solicitar<Suscripcion>(`/api/opticas/${opticaId}/suscripcion/extender`, undefined, {
    metodo: 'POST',
    cuerpo: { dias },
  })
