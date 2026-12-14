import { solicitar, solicitarLista } from './clienteHttp'
import type { CicloSuscripcion, Pago } from '../lib/tipos'

/**
 * Inicia el checkout de la optica activa. En planes permanentes el ciclo se
 * puede omitir: el backend lo deduce del plan.
 */
export const iniciarCheckout = (planCodigo: string, ciclo?: CicloSuscripcion) =>
  solicitar<Pago>('/api/pagos/checkout', undefined, {
    metodo: 'POST',
    cuerpo: ciclo ? { planCodigo, ciclo } : { planCodigo },
  })

/** Inicia el checkout de una optica concreta. Solo master. */
export const iniciarCheckoutParaOptica = (
  opticaId: number,
  planCodigo: string,
  ciclo?: CicloSuscripcion,
) =>
  solicitar<Pago>(`/api/opticas/${opticaId}/pagos/checkout`, undefined, {
    metodo: 'POST',
    cuerpo: ciclo ? { planCodigo, ciclo } : { planCodigo },
  })

/** Estado de un pago de la optica activa. */
export const obtenerPago = (pagoId: number) => solicitar<Pago>(`/api/pagos/${pagoId}`)

/** Cobros de la optica activa. */
export const listarPagos = () => solicitarLista<Pago>('/api/pagos')

/** Historial completo de cobros. Solo master. */
export const listarTodosLosPagos = () => solicitarLista<Pago>('/api/pagos/todos')

/** Confirma un pago en modo simulado (sin credenciales de Mercado Pago). */
export const simularAprobacion = (pagoId: number) =>
  solicitar<Pago>(`/api/pagos/${pagoId}/simular-aprobacion`, undefined, { metodo: 'POST' })
