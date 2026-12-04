import { solicitar } from './clienteHttp'
import type { Atencion, AtencionSolicitud } from '../lib/tipos'

export const registrarAtencion = (solicitud: AtencionSolicitud) =>
  solicitar<Atencion>('/api/atenciones', undefined, {
    metodo: 'POST',
    cuerpo: solicitud,
  })

export const obtenerAtencion = (id: number) => solicitar<Atencion>(`/api/atenciones/${id}`)

export const historialClinico = (clienteId: number) =>
  solicitar<Atencion[]>(`/api/atenciones/cliente/${clienteId}`)

export const misAtenciones = (texto?: string) =>
  solicitar<Atencion[]>('/api/atenciones/mias', texto ? { texto } : undefined)

export const permisoFicha = () =>
  solicitar<{ puedeCrear: boolean }>('/api/atenciones/permiso')
