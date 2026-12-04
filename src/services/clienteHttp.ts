import { limpiarSesion, leerToken } from './sesion'

const BASE = import.meta.env.VITE_API_URL ?? ''

export class ErrorApi extends Error {
  readonly estado: number
  readonly detalles?: Record<string, string>

  constructor(estado: number, mensaje: string, detalles?: Record<string, string>) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado
    this.detalles = detalles
  }

  get mensaje(): string {
    return this.message
  }
}

interface OpcionesSolicitud {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  cuerpo?: unknown
  autenticado?: boolean
}

const construirUrl = (ruta: string, parametros?: Record<string, unknown>): string => {
  const url = new URL(`${BASE}${ruta}`, window.location.origin)
  if (parametros) {
    Object.entries(parametros).forEach(([clave, valor]) => {
      if (valor !== undefined && valor !== null && valor !== '') {
        url.searchParams.set(clave, String(valor))
      }
    })
  }
  return url.toString()
}

const procesarRespuesta = async <T>(respuesta: Response, autenticado: boolean): Promise<T> => {
  if (respuesta.status === 401 && autenticado) {
    limpiarSesion()
    if (!window.location.pathname.startsWith('/login')) {
      window.location.href = '/login'
    }
    throw new ErrorApi(401, 'La sesión expiró. Vuelva a iniciar sesión.')
  }
  if (!respuesta.ok) {
    let mensaje = `Error ${respuesta.status}`
    let detalles: Record<string, string> | undefined
    try {
      const cuerpo = await respuesta.json()
      mensaje = cuerpo.mensaje ?? mensaje
      detalles = cuerpo.detalles ?? undefined
    } catch {
      // respuesta sin cuerpo JSON
    }
    throw new ErrorApi(respuesta.status, mensaje, detalles)
  }
  if (respuesta.status === 204) {
    return undefined as T
  }
  const tipo = respuesta.headers.get('content-type') ?? ''
  if (!tipo.includes('application/json')) {
    // Un proxy o un servicio caído puede devolver HTML con estado 200. Si se
    // entrega ese valor como si fuera JSON, las pantallas fallan al renderizar.
    throw new ErrorApi(
      respuesta.status,
      'El servicio de la API no está disponible (respondió un formato inesperado).',
    )
  }
  return (await respuesta.json()) as T
}

export const solicitar = async <T>(
  ruta: string,
  parametros?: Record<string, unknown>,
  opciones: OpcionesSolicitud = {},
): Promise<T> => {
  const { metodo = 'GET', cuerpo, autenticado = true } = opciones
  const cabeceras: Record<string, string> = { Accept: 'application/json' }
  if (cuerpo !== undefined) {
    cabeceras['Content-Type'] = 'application/json'
  }
  if (autenticado) {
    const token = leerToken()
    if (token) cabeceras.Authorization = `Bearer ${token}`
  }

  const respuesta = await fetch(construirUrl(ruta, parametros), {
    method: metodo,
    headers: cabeceras,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  })
  return procesarRespuesta<T>(respuesta, autenticado)
}

/** Igual que solicitar, pero exige que la API devuelva una lista. */
export const solicitarLista = async <T>(
  ruta: string,
  parametros?: Record<string, unknown>,
  opciones: OpcionesSolicitud = {},
): Promise<T[]> => {
  const datos = await solicitar<unknown>(ruta, parametros, opciones)
  if (!Array.isArray(datos)) {
    throw new ErrorApi(500, 'La API devolvió un formato inesperado.')
  }
  return datos as T[]}

/** Igual que solicitar, pero envia un formulario multipart (archivos). */
export const solicitarFormulario = async <T>(
  ruta: string,
  formulario: FormData,
  opciones: { metodo?: 'POST' | 'PUT'; autenticado?: boolean } = {},
): Promise<T> => {
  const { metodo = 'POST', autenticado = true } = opciones
  const cabeceras: Record<string, string> = { Accept: 'application/json' }
  if (autenticado) {
    const token = leerToken()
    if (token) cabeceras.Authorization = `Bearer ${token}`
  }
  const respuesta = await fetch(construirUrl(ruta), {
    method: metodo,
    headers: cabeceras,
    body: formulario,
  })
  return procesarRespuesta<T>(respuesta, autenticado)
}

export const descargar = async (
  ruta: string,
  parametros?: Record<string, unknown>,
): Promise<{ blob: Blob; nombre: string }> => {
  const cabeceras: Record<string, string> = {}
  const token = leerToken()
  if (token) cabeceras.Authorization = `Bearer ${token}`

  const respuesta = await fetch(construirUrl(ruta, parametros), { headers: cabeceras })
  if (respuesta.status === 401) {
    limpiarSesion()
    window.location.href = '/login'
    throw new ErrorApi(401, 'La sesión expiró')
  }
  if (!respuesta.ok) {
    throw new ErrorApi(respuesta.status, `No fue posible descargar el archivo (${respuesta.status})`)
  }
  const disposicion = respuesta.headers.get('content-disposition') ?? ''
  const coincidencia = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposicion)
  return {
    blob: await respuesta.blob(),
    nombre: coincidencia ? decodeURIComponent(coincidencia[1]) : 'exportacion',
  }
}

export const guardarArchivo = (blob: Blob, nombre: string): void => {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  URL.revokeObjectURL(url)
}
