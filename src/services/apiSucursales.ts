import { solicitar, solicitarLista } from './clienteHttp'
import type { RespuestaLogin } from '../lib/tipos'
import type { SolicitudSucursal, Sucursal } from '../lib/tipos'

/** Cambia la sucursal activa del admin o del master. Devuelve un token nuevo. */
export const cambiarSucursal = (sucursalId: number) =>
  solicitar<RespuestaLogin>('/api/auth/sucursal', undefined, {
    metodo: 'POST',
    cuerpo: { sucursalId },
  })

/** Sucursales de una optica. El master puede ver cualquiera. */
export const listarSucursales = (opticaId: number, soloActivas = false) =>
  solicitarLista<Sucursal>(`/api/opticas/${opticaId}/sucursales`, { soloActivas })

export const obtenerSucursal = (opticaId: number, id: number) =>
  solicitar<Sucursal>(`/api/opticas/${opticaId}/sucursales/${id}`)

export const crearSucursal = (opticaId: number, datos: SolicitudSucursal) =>
  solicitar<Sucursal>(`/api/opticas/${opticaId}/sucursales`, undefined, {
    metodo: 'POST',
    cuerpo: datos,
  })

export const actualizarSucursal = (opticaId: number, id: number, datos: SolicitudSucursal) =>
  solicitar<Sucursal>(`/api/opticas/${opticaId}/sucursales/${id}`, undefined, {
    metodo: 'PUT',
    cuerpo: datos,
  })

export const cambiarEstadoSucursal = (opticaId: number, id: number, activa: boolean) =>
  solicitar<Sucursal>(`/api/opticas/${opticaId}/sucursales/${id}/estado`, { activa }, {
    metodo: 'PUT',
  })

export const eliminarSucursal = (opticaId: number, id: number) =>
  solicitar<void>(`/api/opticas/${opticaId}/sucursales/${id}`, undefined, {
    metodo: 'DELETE',
  })
