import { useCallback, useEffect, useState } from 'react'
import { Modal } from './Comunes'
import { formatoClp } from '../lib/formato'
import { impresionAutomaticaActiva, imprimirTicket } from '../lib/ticket'
import { useSesion } from '../lib/SesionContexto'
import {
  anularBoleta,
  boletasDeOrden,
  descargarPdfBoleta,
  emitirBoleta,
  type DocumentoTributario,
} from '../services/apiDte'
import { ErrorApi, guardarArchivo } from '../services/clienteHttp'

interface Props {
  ordenId: number | null
  numeroOrden: number | null
  clienteNombre: string | null
  totalClp: number
  onCerrar: () => void
  /** Aviso para mostrar arriba en la pagina, fuera del modal. */
  onAviso?: (mensaje: string) => void
}

/**
 * Emision y consulta de la boleta electronica de una orden.
 *
 * <p>Se usa desde el Meson (al cobrar) y desde el Taller (al entregar). La
 * emision es definitiva: el folio se consume ante el SII y no se reutiliza.
 */
export default function ModalBoleta({
  ordenId,
  numeroOrden,
  clienteNombre,
  totalClp,
  onCerrar,
  onAviso,
}: Props) {
  const { sesion } = useSesion()
  const esAdmin = sesion?.rol === 'ADMIN_OPTICA' || sesion?.rol === 'MASTER'

  const [boletas, setBoletas] = useState<DocumentoTributario[]>([])
  const [cargando, setCargando] = useState(false)
  const [emitiendo, setEmitiendo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [descargandoPdf, setDescargandoPdf] = useState<number | null>(null)
  const [imprimiendo, setImprimiendo] = useState<number | null>(null)
  const [anulando, setAnulando] = useState<DocumentoTributario | null>(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null)

  const cargar = useCallback(() => {
    if (ordenId == null) return
    setCargando(true)
    setError(null)
    boletasDeOrden(ordenId)
      .then(setBoletas)
      .catch((ex) =>
        setError(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible consultar las boletas'),
      )
      .finally(() => setCargando(false))
  }, [ordenId])

  useEffect(() => {
    if (ordenId != null) cargar()
  }, [ordenId, cargar])

  const emitir = async () => {
    if (ordenId == null) return
    setError(null)
    setEmitiendo(true)
    try {
      const documento = await emitirBoleta(ordenId)
      setBoletas((previas) => [documento, ...previas])
      onAviso?.(
        `Boleta folio ${documento.folio} emitida y enviada al SII. Estado: ${documento.estado}.`,
      )
      // La boleta se imprime sola al cobrar: el cliente la espera en el meson.
      // Si falla, la emision ya quedo hecha y el boton Imprimir sigue a mano.
      if (impresionAutomaticaActiva()) {
        try {
          await imprimirTicketDeOrden(documento)
        } catch {
          setError(
            `La boleta folio ${documento.folio} se emitió, pero no se pudo imprimir. ` +
              'Use el botón Imprimir para reintentar.',
          )
        }
      }
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible emitir la boleta')
    } finally {
      setEmitiendo(false)
    }
  }

  /**
   * Imprime el ticket de la boleta con el formato del SII.
   *
   * <p>El ticket lo arma el backend como imagen monocroma de 203 dpi: ahi el
   * timbre electronico se dibuja en puntos enteros del cabezal y sale nitido.
   * Armarlo en el navegador hacia que el PDF417 se antialiaseara hasta
   * volverse ilegible.
   */
  const imprimirTicketDeOrden = async (documento: DocumentoTributario) => {
    if (ordenId == null) return
    await imprimirTicket(ordenId, documento.id)
  }

  const descargarPdf = async (documentoId: number) => {
    setDescargandoPdf(documentoId)
    setError(null)
    try {
      const { blob, nombre } = await descargarPdfBoleta(documentoId)
      guardarArchivo(blob, nombre)
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible descargar el PDF')
    } finally {
      setDescargandoPdf(null)
    }
  }

  /** Manda la boleta a la termica con el ticket de 72 mm del backend. */
  const imprimir = async (documento: DocumentoTributario) => {
    setImprimiendo(documento.id)
    setError(null)
    try {
      await imprimirTicketDeOrden(documento)
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible imprimir la boleta')
    } finally {
      setImprimiendo(null)
    }
  }

  const confirmarAnulacion = async () => {
    if (!anulando) return
    setErrorAnulacion(null)
    try {
      const nota = await anularBoleta(anulando.id, motivoAnulacion)
      setAnulando(null)
      onAviso?.(
        `Boleta folio ${anulando.folio} anulada con nota de crédito ${nota.folio}.`,
      )
      cargar()
    } catch (ex) {
      setErrorAnulacion(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible anular la boleta')
    }
  }

  return (
    <>
      <Modal
        abierto={ordenId != null}
        titulo={`Boleta electrónica · Orden N° ${numeroOrden ?? ''}`}
        onCerrar={onCerrar}
      >
        <div className="grid gap-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
            <p className="font-semibold text-slate-900">{clienteNombre}</p>
            <p className="text-xs text-slate-500">Total de la orden: {formatoClp(totalClp)}</p>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}

          {cargando && <p className="text-sm text-slate-500">Consultando boletas…</p>}

          {!cargando && boletas.length === 0 && (
            <div className="grid gap-3">
              <p className="text-sm text-slate-600">
                Esta orden no tiene boleta emitida. La emisión es definitiva: el folio se
                consume ante el SII y no se puede reutilizar.
              </p>
              <div className="flex justify-end gap-2">
                <button type="button" className="boton-secundario" onClick={onCerrar}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="boton-primario"
                  onClick={emitir}
                  disabled={emitiendo}
                >
                  {emitiendo ? 'Emitiendo…' : 'Emitir boleta'}
                </button>
              </div>
            </div>
          )}

          {!cargando && boletas.length > 0 && (
            <div className="grid gap-3">
              {boletas.map((documento) => (
                <div
                  key={documento.id}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900">Folio {documento.folio}</p>
                    <span
                      className={`chip ${
                        documento.estado === 'ACEPTADO'
                          ? 'bg-emerald-100 text-emerald-800 ring-emerald-200'
                          : documento.estado === 'RECHAZADO'
                            ? 'bg-rose-100 text-rose-700 ring-rose-200'
                            : 'bg-amber-100 text-amber-800 ring-amber-200'
                      }`}
                    >
                      {documento.estado}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Neto {formatoClp(documento.netoClp)} · IVA {formatoClp(documento.ivaClp)} ·
                    Total {formatoClp(documento.totalClp)}
                  </p>
                  {documento.respuestaSii && (
                    <p className="mt-1 text-xs text-slate-400">{documento.respuestaSii}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => void imprimir(documento)}
                        disabled={imprimiendo === documento.id || !documento.trackId}
                        title={
                          documento.trackId
                            ? 'Imprimir en térmica de 80 mm'
                            : 'El documento aún no fue enviado al SII'
                        }
                      >
                        {imprimiendo === documento.id ? 'Preparando…' : 'Imprimir 80 mm'}
                      </button>
                      <button
                        type="button"
                        className="text-xs font-semibold text-brand-700 hover:underline disabled:text-slate-400 disabled:hover:no-underline"
                        onClick={() => void descargarPdf(documento.id)}
                        disabled={descargandoPdf === documento.id || !documento.tieneSobre}
                        title={
                          documento.tieneSobre
                            ? 'Descargar la representación impresa con el timbre electrónico'
                            : 'Este documento se emitió antes de guardar el sobre de envío: su PDF no se puede generar'
                        }
                      >
                        {descargandoPdf === documento.id ? 'Generando…' : 'Descargar PDF'}
                      </button>
                    </div>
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
                </div>
              ))}
              <div className="flex justify-end">
                <button type="button" className="boton-secundario" onClick={onCerrar}>
                  Cerrar
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        abierto={anulando !== null}
        titulo={`Anular boleta folio ${anulando?.folio ?? ''}`}
        onCerrar={() => setAnulando(null)}
      >
        {anulando && (
          <div className="grid gap-3">
            <p className="text-sm text-slate-600">
              Se emitirá una nota de crédito que referencia esta boleta. La boleta original
              queda marcada como anulada y no se puede volver a anular.
            </p>
            <label className="grid gap-1 text-sm font-medium text-slate-700">
              Motivo de la anulación
              <input
                type="text"
                maxLength={200}
                value={motivoAnulacion}
                onChange={(e) => setMotivoAnulacion(e.target.value)}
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
              <button type="button" className="boton-secundario" onClick={() => setAnulando(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="boton-primario"
                onClick={() => void confirmarAnulacion()}
                disabled={motivoAnulacion.trim().length === 0}
              >
                Anular boleta
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
