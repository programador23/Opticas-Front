import { useCallback, useEffect, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import { formatoClp, formatoFechaHora } from '../lib/formato'
import { imprimirTicket } from '../lib/ticket'
import { useSesion } from '../lib/SesionContexto'
import {
  actualizarEstadoDocumento,
  anularBoleta,
  descargarPdfBoleta,
  exportarBoletas,
  listarDocumentos,
  reintentarBoleta,
  sincronizarBoletas,
  type DocumentoTributario,
  type PaginaDocumentos,
} from '../services/apiDte'
import { ErrorApi, guardarArchivo } from '../services/clienteHttp'

const TAMANO_PAGINA = 20

const ETIQUETAS_TIPO: Record<number, string> = {
  39: 'Boleta',
  61: 'Nota de crédito',
}

const ETIQUETAS_ESTADO: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  ENVIADO: 'Enviado',
  ACEPTADO: 'Aceptado',
  RECHAZADO: 'Rechazado',
  ANULADO: 'Anulado',
}

const COLORES_ESTADO: Record<string, string> = {
  PENDIENTE: 'bg-slate-100 text-slate-700 ring-slate-200',
  ENVIADO: 'bg-amber-100 text-amber-800 ring-amber-200',
  ACEPTADO: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  RECHAZADO: 'bg-rose-100 text-rose-700 ring-rose-200',
  ANULADO: 'bg-slate-200 text-slate-600 ring-slate-300',
}

/**
 * Listado de boletas electronicas emitidas por la optica.
 *
 * <p>Muestra el estado ante el SII de cada documento y permite descargar el
 * PDF o volver a consultar el estado de los que quedaron en vuelo.
 */
const BoletasPage = () => {
  const { sesion } = useSesion()
  const esAdmin = sesion?.rol === 'ADMIN_OPTICA' || sesion?.rol === 'MASTER'

  const [pagina, setPagina] = useState(0)
  const [datos, setDatos] = useState<PaginaDocumentos | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const [filtroEstado, setFiltroEstado] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('')
  const [descargando, setDescargando] = useState<number | null>(null)
  const [imprimiendo, setImprimiendo] = useState<number | null>(null)
  const [consultando, setConsultando] = useState<number | null>(null)
  const [sincronizando, setSincronizando] = useState(false)
  const [esperaSincronizar, setEsperaSincronizar] = useState(0)
  const [exportando, setExportando] = useState(false)
  const [reintentando, setReintentando] = useState<number | null>(null)
  const [anulando, setAnulando] = useState<DocumentoTributario | null>(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null)
  const [procesandoAnulacion, setProcesandoAnulacion] = useState(false)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    listarDocumentos(pagina, TAMANO_PAGINA, {
      estado: filtroEstado || undefined,
      tipoDte: filtroTipo ? Number(filtroTipo) : undefined,
    })
      .then(setDatos)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [pagina, filtroEstado, filtroTipo])

  useEffect(cargar, [cargar])

  // Cuenta atras del limite de sincronizacion: el backend rechaza con 429 si se
  // llama antes, asi que el boton se deshabilita en vez de dejar que falle.
  useEffect(() => {
    if (esperaSincronizar <= 0) return
    const temporizador = setInterval(() => {
      setEsperaSincronizar((segundos) => Math.max(segundos - 1, 0))
    }, 1000)
    return () => clearInterval(temporizador)
  }, [esperaSincronizar])

  const descargarPdf = async (documento: DocumentoTributario) => {
    setErrorAccion(null)
    setDescargando(documento.id)
    try {
      const { blob, nombre } = await descargarPdfBoleta(documento.id)
      guardarArchivo(blob, nombre)
    } catch (ex) {
      setErrorAccion(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible descargar el PDF',
      )
    } finally {
      setDescargando(null)
    }
  }

  /**
   * Reimprime una boleta en la termica. Sirve para la copia que pide el
   * cliente o para recuperar una impresion que salio mal.
   *
   * <p>El ticket lo arma el backend como imagen monocroma con el timbre
   * electronico dibujado en puntos enteros del cabezal. El PDF firmado de
   * SimpleAPI sigue disponible en el boton "PDF" para el respaldo tributario.
   */
  const imprimir = async (documento: DocumentoTributario) => {
    if (documento.ordenId == null) {
      setErrorAccion('Esta boleta no tiene una orden asociada para reimprimir')
      return
    }
    setErrorAccion(null)
    setImprimiendo(documento.id)
    try {
      await imprimirTicket(documento.ordenId, documento.id)
    } catch (ex) {
      setErrorAccion(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible imprimir la boleta',
      )
    } finally {
      setImprimiendo(null)
    }
  }

  const consultarEstado = async (documento: DocumentoTributario) => {
    setErrorAccion(null)
    setConsultando(documento.id)
    try {
      const actualizado = await actualizarEstadoDocumento(documento.id)
      setDatos((actual) =>
        actual
          ? {
              ...actual,
              contenido: actual.contenido.map((d) =>
                d.id === actualizado.id ? actualizado : d,
              ),
            }
          : actual,
      )
      setAviso(
        `Folio ${actualizado.folio}: ${ETIQUETAS_ESTADO[actualizado.estado] ?? actualizado.estado}`,
      )
    } catch (ex) {
      setErrorAccion(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible consultar el estado',
      )
    } finally {
      setConsultando(null)
    }
  }

  const sincronizar = async () => {
    setErrorAccion(null)
    setAviso(null)
    setSincronizando(true)
    try {
      const { consultados, esperaSegundos } = await sincronizarBoletas()
      setEsperaSincronizar(esperaSegundos)
      cargar()
      setAviso(
        consultados === 0
          ? 'No hay documentos pendientes de confirmar.'
          : `Se consultaron ${consultados} documento${consultados === 1 ? '' : 's'} al SII.`,
      )
    } catch (ex) {
      setErrorAccion(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible sincronizar con el SII',
      )
    } finally {
      setSincronizando(false)
    }
  }

  const exportar = async () => {
    setErrorAccion(null)
    setExportando(true)
    try {
      const { blob, nombre } = await exportarBoletas({
        estado: filtroEstado || undefined,
        tipoDte: filtroTipo ? Number(filtroTipo) : undefined,
      })
      guardarArchivo(blob, nombre)
    } catch (ex) {
      setErrorAccion(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible exportar las boletas',
      )
    } finally {
      setExportando(false)
    }
  }

  const reintentar = async (documento: DocumentoTributario) => {
    setErrorAccion(null)
    setAviso(null)
    setReintentando(documento.id)
    try {
      const nuevo = await reintentarBoleta(documento.id)
      setAviso(
        `Boleta folio ${documento.folio} reintentada con el folio ${nuevo.folio}.`,
      )
      cargar()
    } catch (ex) {
      setErrorAccion(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible reintentar la emisión',
      )
    } finally {
      setReintentando(null)
    }
  }

  const confirmarAnulacion = async () => {
    if (!anulando) return
    setErrorAnulacion(null)
    setProcesandoAnulacion(true)
    try {
      const nota = await anularBoleta(anulando.id, motivoAnulacion.trim())
      setAnulando(null)
      setMotivoAnulacion('')
      setAviso(
        `Boleta folio ${nota.referenciaFolio} anulada con nota de crédito ${nota.folio}.`,
      )
      cargar()
    } catch (ex) {
      setErrorAnulacion(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible anular la boleta',
      )
    } finally {
      setProcesandoAnulacion(false)
    }
  }

  if (cargando && !datos) return <Cargando texto="Cargando boletas…" />
  if (error != null) return <MensajeError error={error} onReintentar={cargar} />

  const documentos = datos?.contenido ?? []
  const totalPaginas = datos?.totalPaginas ?? 0

  return (
    <div className="grid min-w-0 gap-5">
      <header className="border-b border-slate-200 pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-700">
          Operación
        </p>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">Boletas</h1>
            <p className="mt-1 text-sm text-slate-500">
              Documentos emitidos ante el SII, con su estado de recepción.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void exportar()}
              disabled={exportando}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:text-slate-400"
              title="Descarga el libro de boletas en CSV con los filtros aplicados"
            >
              {exportando ? 'Exportando…' : 'Exportar CSV'}
            </button>
            <button
              type="button"
              onClick={() => void sincronizar()}
              disabled={sincronizando || esperaSincronizar > 0}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:text-slate-400"
              title={
                esperaSincronizar > 0
                  ? `Cada consulta consume cuota de SimpleAPI. Disponible en ${esperaSincronizar} s`
                  : 'Vuelve a preguntar al SII el estado de los documentos en vuelo'
              }
            >
              {sincronizando
                ? 'Sincronizando…'
                : esperaSincronizar > 0
                  ? `Sincronizar en ${esperaSincronizar} s`
                  : 'Sincronizar con el SII'}
            </button>
          </div>
        </div>
      </header>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {errorAccion && <Aviso tipo="alerta">{errorAccion}</Aviso>}

      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-semibold text-slate-600">
          Estado
          <select
            value={filtroEstado}
            onChange={(evento) => {
              setFiltroEstado(evento.target.value)
              setPagina(0)
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800"
          >
            <option value="">Todos</option>
            <option value="ACEPTADO">Aceptado</option>
            <option value="ENVIADO">Enviado</option>
            <option value="RECHAZADO">Rechazado</option>
            <option value="ANULADO">Anulado</option>
            <option value="PENDIENTE">Pendiente</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-slate-600">
          Tipo
          <select
            value={filtroTipo}
            onChange={(evento) => {
              setFiltroTipo(evento.target.value)
              setPagina(0)
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800"
          >
            <option value="">Todos</option>
            <option value="39">Boleta</option>
            <option value="61">Nota de crédito</option>
          </select>
        </label>
        {(filtroEstado || filtroTipo) && (
          <button
            type="button"
            onClick={() => {
              setFiltroEstado('')
              setFiltroTipo('')
              setPagina(0)
            }}
            className="pb-2 text-xs font-semibold text-brand-700 hover:underline"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {documentos.length === 0 ? (
        <MensajeVacio>
          {filtroEstado || filtroTipo ? (
            <>
              <p className="font-semibold text-slate-700">Sin resultados</p>
              <p className="mt-1">
                Ningún documento coincide con los filtros aplicados.
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold text-slate-700">Sin boletas emitidas</p>
              <p className="mt-1">
                Las boletas aparecen aquí en cuanto se emiten desde el mesón.
              </p>
            </>
          )}
        </MensajeVacio>
      ) : (
        <section className="tarjeta overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Folio</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Orden</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Emitida</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documentos.map((documento) => (
                  <tr key={documento.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {documento.folio}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {ETIQUETAS_TIPO[documento.tipoDte] ?? `Tipo ${documento.tipoDte}`}
                      {documento.referenciaFolio != null && (
                        <span className="block text-xs text-slate-400">
                          Anula folio {documento.referenciaFolio}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="block text-slate-900">
                        {documento.receptorNombre}
                      </span>
                      <span className="block text-xs text-slate-400">
                        {documento.receptorRut}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {documento.numeroOrden != null ? `N° ${documento.numeroOrden}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatoClp(documento.totalClp)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`chip ${
                          COLORES_ESTADO[documento.estado] ??
                          'bg-slate-100 text-slate-700 ring-slate-200'
                        }`}
                      >
                        {ETIQUETAS_ESTADO[documento.estado] ?? documento.estado}
                      </span>
                      {documento.estado === 'RECHAZADO' && documento.respuestaSii && (
                        <span
                          className="mt-1 block max-w-[220px] truncate text-xs text-rose-600"
                          title={documento.respuestaSii}
                        >
                          {documento.respuestaSii}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatoFechaHora(documento.emitidoEn)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-3">
                        {documento.estado === 'ENVIADO' && (
                          <button
                            type="button"
                            className="text-xs font-semibold text-brand-700 hover:underline"
                            onClick={() => void consultarEstado(documento)}
                            disabled={consultando === documento.id}
                          >
                            {consultando === documento.id ? 'Consultando…' : 'Consultar'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="text-xs font-semibold text-brand-700 hover:underline disabled:text-slate-400"
                          onClick={() => void imprimir(documento)}
                          disabled={imprimiendo === documento.id || !documento.trackId}
                          title={
                            documento.trackId
                              ? 'Imprimir en térmica de 80 mm'
                              : 'El documento aún no fue enviado al SII'
                          }
                        >
                          {imprimiendo === documento.id ? 'Preparando…' : 'Imprimir'}
                        </button>
                        <button
                          type="button"
                          className="text-xs font-semibold text-brand-700 hover:underline disabled:text-slate-400"
                          onClick={() => void descargarPdf(documento)}
                          disabled={descargando === documento.id || !documento.tieneSobre}
                          title={
                            documento.tieneSobre
                              ? 'Descargar la representación impresa con el timbre electrónico'
                              : 'Emitido antes de guardar el sobre de envío: el PDF no se puede generar'
                          }
                        >
                          {descargando === documento.id ? 'Generando…' : 'PDF'}
                        </button>
                        {documento.estado === 'RECHAZADO' && (
                          <button
                            type="button"
                            className="text-xs font-semibold text-brand-700 hover:underline disabled:text-slate-400"
                            onClick={() => void reintentar(documento)}
                            disabled={reintentando === documento.id}
                            title="Emite un documento nuevo con el siguiente folio"
                          >
                            {reintentando === documento.id ? 'Reintentando…' : 'Reintentar'}
                          </button>
                        )}
                        {esAdmin &&
                          documento.tipoDte === 39 &&
                          documento.estado === 'ACEPTADO' && (
                            <button
                              type="button"
                              className="text-xs font-semibold text-rose-600 hover:underline"
                              onClick={() => {
                                setAnulando(documento)
                                setMotivoAnulacion('')
                                setErrorAnulacion(null)
                              }}
                            >
                              Anular
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPaginas > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
              <p className="text-slate-500">
                {datos?.total ?? 0} documentos · página {pagina + 1} de {totalPaginas}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="boton-secundario"
                  onClick={() => setPagina((p) => Math.max(p - 1, 0))}
                  disabled={pagina === 0}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="boton-secundario"
                  onClick={() => setPagina((p) => Math.min(p + 1, totalPaginas - 1))}
                  disabled={pagina >= totalPaginas - 1}
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {!esAdmin && documentos.length > 0 && (
        <p className="text-xs text-slate-400">
          Para anular una boleta se requiere un administrador.
        </p>
      )}

      <Modal
        abierto={anulando !== null}
        titulo={`Anular boleta folio ${anulando?.folio ?? ''}`}
        onCerrar={() => setAnulando(null)}
      >
        {anulando && (
          <div className="grid gap-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <p className="font-semibold">Esta acción emite una nota de crédito ante el SII.</p>
              <p className="mt-1 text-xs">
                La boleta original no se borra: queda marcada como anulada y se emite un
                documento nuevo que la referencia. El folio de la nota de crédito se consume.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <p className="font-semibold text-slate-900">{anulando.receptorNombre}</p>
              <p className="text-xs text-slate-500">
                Total {formatoClp(anulando.totalClp)} · emitida{' '}
                {formatoFechaHora(anulando.emitidoEn)}
              </p>
            </div>

            <label className="grid gap-1 text-sm font-medium text-slate-700">
              Motivo de la anulación
              <input
                type="text"
                maxLength={200}
                value={motivoAnulacion}
                onChange={(evento) => setMotivoAnulacion(evento.target.value)}
                placeholder="Ej: devolución del cliente"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            {errorAnulacion && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {errorAnulacion}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="boton-secundario"
                onClick={() => setAnulando(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="boton-peligro"
                onClick={() => void confirmarAnulacion()}
                disabled={procesandoAnulacion || motivoAnulacion.trim().length === 0}
              >
                {procesandoAnulacion ? 'Anulando…' : 'Anular boleta'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default BoletasPage
