import { descargar, guardarArchivo, solicitar, solicitarFormulario } from './clienteHttp'

export interface MiOptica {
  id: number
  nombre: string
  slug: string
  rutEmpresa: string
  razonSocial: string | null
  giro: string | null
  direccion: string
  comuna: string
  region: string | null
  telefono: string | null
  emailContacto: string | null
  sitioWeb: string | null
  colorMarca: string
  logoHash: string | null
  pieDocumento: string | null
  mensajeReceta: string | null
  diasAlertaStock: number
  horaApertura: string
  horaCierre: string
  activa: boolean
}

export type SolicitudMiOptica = Omit<MiOptica, 'id' | 'slug' | 'rutEmpresa' | 'logoHash' | 'activa'>

export const obtenerMiOptica = () => solicitar<MiOptica>('/api/mi-optica')

export const actualizarMiOptica = (datos: SolicitudMiOptica) =>
  solicitar<MiOptica>('/api/mi-optica', undefined, { metodo: 'PUT', cuerpo: datos })

/** Reemplaza el logo de la optica activa. */
export const subirLogoMiOptica = (archivo: File) => {
  const datos = new FormData()
  datos.append('archivo', archivo)
  return solicitarFormulario<MiOptica>('/api/mi-optica/logo', datos)
}

/** Quita el logo y vuelve al isotipo de Enfoca. */
export const quitarLogoMiOptica = () =>
  solicitar<MiOptica>('/api/mi-optica/logo', undefined, { metodo: 'DELETE' })

export interface Previsualizacion {
  fila: number
  rut: string
  nombreCompleto: string
  telefono: string | null
  email: string | null
}

export interface ErrorFila {
  numeroFila: number
  columna: string
  mensaje: string
}

export interface ResumenImportacion {
  listos: number
  yaExisten: number
  conErrores: number
  muestraListos: Previsualizacion[]
  muestraExistentes: Previsualizacion[]
  errores: ErrorFila[]
}

export interface ResultadoImportacion {
  creados: number
  omitidos: number
}

const formularioCon = (archivo: File) => {
  const datos = new FormData()
  datos.append('archivo', archivo)
  return datos
}

export const previsualizarImportacion = (archivo: File) =>
  solicitarFormulario<ResumenImportacion>(
    '/api/clientes/importar/previsualizar',
    formularioCon(archivo),
  )

export const confirmarImportacion = (archivo: File) =>
  solicitarFormulario<ResultadoImportacion>(
    '/api/clientes/importar/confirmar',
    formularioCon(archivo),
  )

export const descargarPlantillaClientes = async () => {
  const { blob, nombre } = await descargar('/api/clientes/importar/plantilla')
  guardarArchivo(blob, nombre)
}
