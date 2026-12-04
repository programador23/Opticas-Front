import { solicitar, solicitarLista } from './clienteHttp'
import type {
  CicloSuscripcion,
  Plan,
  RegistroCreado,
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

/** Estado de la suscripcion de la optica activa. */
export const obtenerSuscripcion = () => solicitar<Suscripcion>('/api/suscripcion')

/** El master activa o renueva el cobro de una optica. */
export const activarSuscripcion = (opticaId: number, planCodigo: string, ciclo: CicloSuscripcion) =>
  solicitar<Suscripcion>(`/api/opticas/${opticaId}/suscripcion`, undefined, {
    metodo: 'POST',
    cuerpo: { planCodigo, ciclo },
  })
