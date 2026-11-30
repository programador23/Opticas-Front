import { solicitar, solicitarLista } from './clienteHttp'
import type {
  Cliente,
  Optica,
  Pagina,
  Receta,
  RespuestaLogin,
  Sesion,
  SolicitudOptica,
} from '../lib/tipos'

export const autenticar = (email: string, password: string) =>
  solicitar<RespuestaLogin>('/api/auth/login', undefined, {
    metodo: 'POST',
    cuerpo: { email, password },
    autenticado: false,
  })

export const sesionActual = () => solicitar<Sesion>('/api/auth/sesion')

export const cambiarOptica = (opticaId: number) =>
  solicitar<RespuestaLogin>('/api/auth/optica', undefined, {
    metodo: 'POST',
    cuerpo: { opticaId },
  })

export const listarOpticas = () => solicitarLista<Optica>('/api/opticas')

export const crearOptica = (cuerpo: SolicitudOptica) =>
  solicitar<Optica>('/api/opticas', undefined, { metodo: 'POST', cuerpo })

export const buscarClientes = (texto: string, pagina = 0, tamano = 20) =>
  solicitar<Pagina<Cliente>>('/api/clientes', { texto, pagina, tamano })

export const clientePorRut = (rut: string) =>
  solicitar<Cliente>(`/api/clientes/rut/${encodeURIComponent(rut)}`)

export const crearCliente = (cuerpo: {
  rut: string
  nombreCompleto: string
  telefonoWhatsapp?: string
  email?: string
  notas?: string
}) => solicitar<Cliente>('/api/clientes', undefined, { metodo: 'POST', cuerpo })

export const actualizarCliente = (id: number, cuerpo: {
  rut: string
  nombreCompleto: string
  telefonoWhatsapp?: string
  email?: string
  notas?: string
}) => solicitar<Cliente>(`/api/clientes/${id}`, undefined, { metodo: 'PUT', cuerpo })

export const recetasVigentesCliente = (id: number) =>
  solicitarLista<Receta>(`/api/clientes/${id}/recetas-vigentes`)

export const historialCliente = (id: number) =>
  solicitar<{ cliente: Cliente; recetas: Receta[]; ordenes: unknown[] }>(
    `/api/clientes/${id}/historial`,
  )
