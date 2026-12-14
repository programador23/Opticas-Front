import { descargar, solicitar, solicitarFormulario } from './clienteHttp'

export interface DatosTributarios {
  razonSocial: string
  giroSii: string
  acteco: number
  codigoSucursal: number
  direccion: string
  comuna: string
  boletasCertificadas: boolean
  boletasHabilitadas: boolean
  boletasVerificadas: boolean
  verificadoEn: string | null
  pruebaFolio: number | null
  pruebaEstado: string | null
  pruebaMensaje: string | null
  certificadoEn: string | null
  /**
   * Imprime comprobante de venta no fiscal. Convive con las boletas: la boleta
   * respalda la venta pagada completa y el comprobante los abonos parciales.
   */
  comprobanteHabilitado: boolean
}

export interface CertificadoTributario {
  cargado: boolean
  nombreArchivo: string | null
  venceEn: string | null
  subidoEn: string | null
}

export interface FoliosTributarios {
  disponibles: number
  folioDesde: number | null
  folioHasta: number | null
  folioActual: number | null
  umbralAviso: number
}

export interface EstadoTributario {
  configurado: boolean
  puedeEmitir: boolean
  motivo: string | null
  datos: DatosTributarios | null
  certificado: CertificadoTributario
  folios: FoliosTributarios
  /** Folios de nota de credito (tipo 61): sin ellos no se puede anular. */
  foliosNotaCredito: FoliosTributarios
  /** Hay un plan pagado vigente: la prueba gratuita no habilita boletas. */
  planPagado: boolean
}

export interface DocumentoTributario {
  id: number
  ordenId: number | null
  numeroOrden: number | null
  tipoDte: number
  folio: number
  estado: 'PENDIENTE' | 'ENVIADO' | 'ACEPTADO' | 'RECHAZADO' | 'ANULADO'
  trackId: string | null
  netoClp: number
  ivaClp: number
  totalClp: number
  receptorRut: string
  receptorNombre: string
  referenciaTipoDte: number | null
  referenciaFolio: number | null
  motivoAnulacion: string | null
  tienePdf: boolean
    /**
     * Hay DTE guardado, asi que el PDF se puede generar o regenerar.
     * Los documentos emitidos antes de guardarlo vienen en false.
     */
    tieneDte: boolean
  respuestaSii: string | null
  emitidoEn: string
}

export interface PaginaDocumentos {
  contenido: DocumentoTributario[]
  pagina: number
  totalPaginas: number
  total: number
}

export const obtenerEstadoTributario = () =>
  solicitar<EstadoTributario>('/api/mi-optica/tributario')

/**
 * Disponibilidad del modulo de boletas para cualquier rol de mostrador. El
 * estado tributario completo es solo del administrador, pero el vendedor
 * necesita saber con que documento respaldar la venta al cobrar.
 *
 * <p>Boleta y comprobante conviven: la boleta respalda la venta pagada
 * completa y el comprobante los abonos parciales, que no pueden emitir boleta
 * porque el SII exige el total pagado.
 */
export const obtenerDisponibilidadBoletas = () =>
  solicitar<{ habilitadas: boolean; comprobanteHabilitado: boolean }>(
    '/api/mi-optica/boletas-habilitadas',
  )

/**
 * Emite una boleta de prueba. Es el ultimo paso antes de habilitar la emision
 * real: si el SII la acepta, la optica queda verificada.
 */
export const probarEmisionBoletas = () =>
  solicitar<EstadoTributario>('/api/mi-optica/prueba', undefined, { metodo: 'POST' })

export const guardarDatosTributarios = (
  datos: Omit<
    DatosTributarios,
    | 'certificadoEn'
    | 'boletasVerificadas'
    | 'verificadoEn'
    | 'pruebaFolio'
    | 'pruebaEstado'
    | 'pruebaMensaje'
  >,
) =>
  solicitar<EstadoTributario>('/api/mi-optica/tributario', undefined, {
    metodo: 'PUT',
    cuerpo: datos,
  })

/**
 * Cambia solo los interruptores de boletas y comprobante.
 *
 * <p>No usa el PUT de datos tributarios porque ese exige el formulario del
 * emisor completo: una optica que aun no configura el SII igual necesita
 * poder apagar el comprobante no fiscal.
 */
export const actualizarInterruptoresTributarios = (cambios: {
  boletasHabilitadas?: boolean
  comprobanteHabilitado?: boolean
}) =>
  solicitar<EstadoTributario>('/api/mi-optica/tributario/interruptores', undefined, {
    metodo: 'PATCH',
    cuerpo: cambios,
  })

export const subirCertificado = (archivo: File, clave: string) => {
  const datos = new FormData()
  datos.append('archivo', archivo)
  datos.append('clave', clave)
  return solicitarFormulario<EstadoTributario>('/api/mi-optica/certificado', datos)
}

export const quitarCertificado = () =>
  solicitar<EstadoTributario>('/api/mi-optica/certificado', undefined, { metodo: 'DELETE' })

/**
 * Descarga un CAF nuevo desde el SII. Requiere el certificado cargado.
 *
 * @param tipoDte 39 para boletas, 61 para notas de credito (anulaciones)
 */
export const descargarFolios = (cantidad = 100, tipoDte = 39) =>
  solicitar<EstadoTributario>(
    `/api/mi-optica/folios?cantidad=${cantidad}&tipoDte=${tipoDte}`,
    undefined,
    { metodo: 'POST' },
  )

/**
 * Fuerza la sincronizacion de los documentos en vuelo. El backend tambien lo
 * hace cada 5 minutos; esto evita esperar cuando se acaba de emitir.
 *
 * <p>El backend limita a una llamada por minuto y optica: cada consulta
 * consume cuota de SimpleAPI. Si se llama antes, responde 429.
 */
export const sincronizarBoletas = () =>
  solicitar<{ consultados: number; esperaSegundos: number }>(
    '/api/mi-optica/boletas/sincronizar',
    undefined,
    { metodo: 'POST' },
  )

export const emitirBoleta = (ordenId: number) =>
  solicitar<DocumentoTributario>(`/api/ordenes/${ordenId}/boleta`, undefined, { metodo: 'POST' })

export const boletasDeOrden = (ordenId: number) =>
  solicitar<DocumentoTributario[]>(`/api/ordenes/${ordenId}/boletas`)

/** Listado paginado de boletas de la optica, del mas reciente al mas antiguo. */
export const listarDocumentos = (
  pagina = 0,
  tamano = 20,
  filtros: { estado?: string; tipoDte?: number } = {},
) => {
  const parametros = new URLSearchParams({
    pagina: String(pagina),
    tamano: String(tamano),
  })
  if (filtros.estado) parametros.set('estado', filtros.estado)
  if (filtros.tipoDte != null) parametros.set('tipoDte', String(filtros.tipoDte))
  return solicitar<PaginaDocumentos>(`/api/documentos?${parametros.toString()}`)
}

export const actualizarEstadoDocumento = (id: number) =>
  solicitar<DocumentoTributario>(`/api/documentos/${id}/estado`, undefined, { metodo: 'POST' })

/**
 * Reintenta una boleta rechazada. El SII no permite reenviar un folio ya
 * usado, asi que el backend emite un documento nuevo con el siguiente folio.
 */
export const reintentarBoleta = (id: number) =>
  solicitar<DocumentoTributario>(`/api/documentos/${id}/reintentar`, undefined, {
    metodo: 'POST',
  })

/** Descarga el libro de boletas en CSV, con los filtros activos. */
export const exportarBoletas = (filtros: { estado?: string; tipoDte?: number } = {}) => {
  const parametros = new URLSearchParams()
  if (filtros.estado) parametros.set('estado', filtros.estado)
  if (filtros.tipoDte != null) parametros.set('tipoDte', String(filtros.tipoDte))
  const consulta = parametros.toString()
  return descargar(`/api/documentos/exportar${consulta ? `?${consulta}` : ''}`)
}

export const descargarPdfBoleta = (id: number) =>
  descargar(`/api/documentos/${id}/pdf`)

/**
 * Vista previa del ticket armada por el backend.
 *
 * <p>Es la misma imagen que se manda a la termica, con datos de ejemplo. Se
 * pide como blob porque la ruta exige el token en la cabecera Authorization,
 * que un `<img src>` no envia.
 *
 * @param conTimbre true para la boleta electronica, false para el comprobante
 */
export const vistaPreviaTicket = async (conTimbre: boolean): Promise<string> => {
  const { blob } = await descargar(`/api/mi-optica/ticket.png?timbre=${conTimbre}`)
  return URL.createObjectURL(blob)
}

/** Anula una boleta emitiendo una nota de credito. Solo el administrador. */
export const anularBoleta = (id: number, motivo: string) =>
  solicitar<DocumentoTributario>(`/api/documentos/${id}/anular`, undefined, {
    metodo: 'POST',
    cuerpo: { motivo },
  })
