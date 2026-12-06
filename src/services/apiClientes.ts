import { solicitar, solicitarFormulario, solicitarLista } from './clienteHttp'
import type {
  Cliente,
  Optica,
  Pagina,
  Receta,
  RespuestaLogin,
  Sesion,
  SolicitudActualizacionOptica,
  SolicitudActualizacionUsuario,
  SolicitudOptica,
  SolicitudUsuario,
  Usuario,
} from '../lib/tipos'

export const autenticar = (email: string, password: string) =>
  solicitar<RespuestaLogin>('/api/auth/login', undefined, {
    metodo: 'POST',
    cuerpo: { email, password },
    autenticado: false,
  })

/** Login con Google: el backend verifica el ID token y emite el mismo JWT. */
export const autenticarConGoogle = (idToken: string) =>
  solicitar<RespuestaLogin>('/api/auth/google', undefined, {
    metodo: 'POST',
    cuerpo: { idToken },
    autenticado: false,
  })

export const sesionActual = () => solicitar<Sesion>('/api/auth/sesion')

export const cambiarPasswordPropia = (passwordActual: string, passwordNueva: string) =>
  solicitar<void>('/api/auth/password', undefined, {
    metodo: 'PUT',
    cuerpo: { passwordActual, passwordNueva },
  })

export const cambiarOptica = (opticaId: number) =>
  solicitar<RespuestaLogin>('/api/auth/optica', undefined, {
    metodo: 'POST',
    cuerpo: { opticaId },
  })

export const listarOpticas = () => solicitarLista<Optica>('/api/opticas')

export const crearOptica = (cuerpo: SolicitudOptica) =>
  solicitar<Optica>('/api/opticas', undefined, { metodo: 'POST', cuerpo })

export const actualizarOptica = (id: number, cuerpo: SolicitudActualizacionOptica) =>
  solicitar<Optica>(`/api/opticas/${id}`, undefined, { metodo: 'PUT', cuerpo })

/** Elimina una optica y todos sus datos. Solo master. Irreversible. */
export const eliminarOptica = (id: number) =>
  solicitar<void>(`/api/opticas/${id}`, undefined, { metodo: 'DELETE' })

export const listarUsuarios = (opticaId: number) =>
  solicitarLista<Usuario>(`/api/opticas/${opticaId}/usuarios`)

export interface LimiteUsuarios {
  usados: number
  maximo: number | null
  puedeAgregar: boolean
}

/** Cupo de usuarios del plan. maximo nulo significa ilimitado. */
export const limiteUsuarios = (opticaId: number) =>
  solicitar<LimiteUsuarios>(`/api/opticas/${opticaId}/usuarios/limite`)

export const crearUsuario = (opticaId: number, cuerpo: SolicitudUsuario) =>
  solicitar<Usuario>(`/api/opticas/${opticaId}/usuarios`, undefined, { metodo: 'POST', cuerpo })

export const actualizarUsuario = (
  opticaId: number,
  id: number,
  cuerpo: SolicitudActualizacionUsuario,
) => solicitar<Usuario>(`/api/opticas/${opticaId}/usuarios/${id}`, undefined, {
  metodo: 'PUT',
  cuerpo,
})

export const cambiarPasswordUsuario = (opticaId: number, id: number, password: string) =>
  solicitar<Usuario>(`/api/opticas/${opticaId}/usuarios/${id}/password`, undefined, {
    metodo: 'PUT',
    cuerpo: { password },
  })

export const eliminarUsuario = (opticaId: number, id: number) =>
  solicitar<void>(`/api/opticas/${opticaId}/usuarios/${id}`, undefined, { metodo: 'DELETE' })

export const subirLogoOptica = (opticaId: number, archivo: File) => {
  const formulario = new FormData()
  formulario.append('archivo', archivo)
  return solicitarFormulario<Optica>(`/api/opticas/${opticaId}/logo`, formulario)
}

export const quitarLogoOptica = (opticaId: number) =>
  solicitar<Optica>(`/api/opticas/${opticaId}/logo`, undefined, { metodo: 'DELETE' })

/** URL publica del logo. El hash fuerza la recarga cuando la imagen cambia. */
export const urlLogoOptica = (opticaId: number, hash?: string | null) =>
  `/api/opticas/${opticaId}/logo${hash ? `?v=${hash.slice(0, 12)}` : ''}`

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
