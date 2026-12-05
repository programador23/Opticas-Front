import { solicitar } from './clienteHttp'
import type { Auditoria, Pagina } from '../lib/tipos'

export interface FiltroAuditoria {
  opticaId?: number
  recurso?: string
  recursoId?: number
  email?: string
  resultado?: string
  desde?: string
  hasta?: string
  pagina?: number
  tamano?: number
}

export const listarAuditoria = (filtro: FiltroAuditoria = {}) =>
  solicitar<Pagina<Auditoria>>('/api/auditoria', filtro as Record<string, unknown>)
