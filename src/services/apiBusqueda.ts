import { solicitar } from './clienteHttp'

export interface ItemBusqueda {
  tipo: 'CLIENTE' | 'ORDEN' | 'RECETA'
  id: number
  titulo: string
  detalle: string
  ruta: string
}

export interface ResultadoBusqueda {
  clientes: ItemBusqueda[]
  ordenes: ItemBusqueda[]
  recetas: ItemBusqueda[]
}

export const buscarGlobal = (texto: string) =>
  solicitar<ResultadoBusqueda>('/api/buscar', { texto })
