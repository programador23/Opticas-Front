import { solicitar } from './clienteHttp'

export interface OrdenResumen {
  id: number
  numeroOrden: number
  clienteNombre: string
  estado: string
  saldoClp: number
  fechaPrometida: string | null
  diasAtraso: number
}

export interface CitaResumen {
  id: number
  hora: string
  clienteNombre: string
  profesionalNombre: string
  estado: string
}

export interface Inicio {
  fecha: string
  cobradoHoyClp: number
  cobradoEfectivoClp: number
  cobradoTarjetaClp: number
  cobradoTransferenciaClp: number
  ventasHoy: number
  porCobrarClp: number
  ordenesPorCobrar: number
  ordenesAtrasadas: number
  cotizacionesVigentes: number
  citasHoy: number
  productosStockBajo: number
  atrasadas: OrdenResumen[]
  listasParaEntrega: OrdenResumen[]
  proximasCitas: CitaResumen[]
}

export const resumenInicio = () => solicitar<Inicio>('/api/inicio')
