import { useCallback, useEffect, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio } from '../components/Comunes'
import { formatoClp, formatoFechaHora } from '../lib/formato'
import { useSesion } from '../lib/SesionContexto'
import {
  actualizarEstadoDocumento,
  descargarPdfBoleta,
  listarDocumentos,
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
  const [descargando, setDescargando] = useState<number | null>(null)
  const [consultando, setConsultando] = useState<number | null>(null)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    listarDocumentos(pagina, TAMANO_PAGINA)
      .then(setDatos)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [pagina])

  useEffect(cargar, [cargar])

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
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Boletas</h1>
        <p className="mt-1 text-sm text-slate-500">
          Documentos emitidos ante el SII, con su estado de recepción.
        </p>
      </header>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {errorAccion && <Aviso tipo="alerta">{errorAccion}</Aviso>}

      {documentos.length === 0 ? (
        <MensajeVacio>
          <p className="font-semibold text-slate-700">Sin boletas emitidas</p>
          <p className="mt-1">
            Las boletas aparecen aquí en cuanto se emiten desde el mesón.
          </p>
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
                          onClick={() => void descargarPdf(documento)}
                          disabled={descargando === documento.id}
                        >
                          {descargando === documento.id ? 'Generando…' : 'PDF'}
                        </button>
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
    </div>
  )
}

export default BoletasPage
