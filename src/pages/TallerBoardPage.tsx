import { useCallback, useEffect, useMemo, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import {
  COLORES_ESTADO,
  ETIQUETAS_ESTADO,
  ETIQUETAS_MEDIO_PAGO,
  enlaceWhatsapp,
  formatoClp,
  formatoFecha,
} from '../lib/formato'
import type { EstadoOrden, MedioPago, Orden } from '../lib/tipos'
import { cambiarEstadoOrden, registrarPago, tableroTaller } from '../services/apiOptica'
import { boletasDeOrden, descargarPdfBoleta, emitirBoleta, anularBoleta, type DocumentoTributario } from '../services/apiDte'
import { ErrorApi, guardarArchivo } from '../services/clienteHttp'
import { useSesion } from '../lib/SesionContexto'

const COLUMNAS: EstadoOrden[] = [
  'COTIZACION',
  'EN_LABORATORIO',
  'EN_BISELADO',
  'LISTO_PARA_ENTREGA',
  'ENTREGADO',
]

/**
 * Estado siguiente del flujo normal de produccion.
 *
 * COTIZACION no avanza: es una oferta de precio que vence sola a las 24 horas.
 * Si el cliente acepta, se confirma la venta desde el meson, que es donde se
 * cobra el abono y se asigna el folio MINSAL.
 */
const SIGUIENTE: Partial<Record<EstadoOrden, EstadoOrden>> = {
  EN_LABORATORIO: 'EN_BISELADO',
  EN_BISELADO: 'LISTO_PARA_ENTREGA',
  LISTO_PARA_ENTREGA: 'ENTREGADO',
}

const TallerBoardPage = () => {
  const { sesion } = useSesion()
  const esAdmin = sesion?.rol === 'ADMIN_OPTICA' || sesion?.rol === 'MASTER'
  const [ordenes, setOrdenes] = useState<Orden[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [procesando, setProcesando] = useState<number | null>(null)

  const [cobro, setCobro] = useState<Orden | null>(null)
  const [detalle, setDetalle] = useState<Orden | null>(null)
  const [medioPago, setMedioPago] = useState<MedioPago>('EFECTIVO')
  const [monto, setMonto] = useState(0)
  const [referencia, setReferencia] = useState('')
  const [errorCobro, setErrorCobro] = useState<string | null>(null)

  const [boleta, setBoleta] = useState<Orden | null>(null)
  const [boletas, setBoletas] = useState<DocumentoTributario[]>([])
  const [cargandoBoletas, setCargandoBoletas] = useState(false)
  const [emitiendo, setEmitiendo] = useState(false)
  const [errorBoleta, setErrorBoleta] = useState<string | null>(null)
  const [descargandoPdf, setDescargandoPdf] = useState<number | null>(null)
  const [anulando, setAnulando] = useState<DocumentoTributario | null>(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null)
  const [procesandoAnulacion, setProcesandoAnulacion] = useState(false)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    tableroTaller()
      .then(setOrdenes)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [])

  useEffect(cargar, [cargar])

  const porEstado = useMemo(() => {
    const mapa = new Map<EstadoOrden, Orden[]>()
    COLUMNAS.forEach((estado) => mapa.set(estado, []))
    ordenes.forEach((orden) => {
      const lista = mapa.get(orden.estado)
      if (lista) lista.push(orden)
    })
    return mapa
  }, [ordenes])

  const mover = async (orden: Orden, destino: EstadoOrden) => {
    setProcesando(orden.id)
    setError(null)
    setAviso(null)
    try {
      const actualizada = await cambiarEstadoOrden(orden.id, destino)
      setOrdenes((actuales) =>
        actuales.map((item) => (item.id === actualizada.id ? actualizada : item)),
      )
      setAviso(`Orden N° ${actualizada.numeroOrden} → ${ETIQUETAS_ESTADO[destino]}`)
    } catch (ex) {
      if (ex instanceof ErrorApi && ex.estado === 409 && destino === 'ENTREGADO') {
        setCobro(orden)
        setMonto(orden.saldoClp)
        setErrorCobro(ex.mensaje)
      } else {
        setError(ex)
      }
    } finally {
      setProcesando(null)
    }
  }

  const cobrar = async () => {
    if (!cobro) return
    setErrorCobro(null)
    try {
      await registrarPago(cobro.id, { medioPago, montoClp: monto, referencia: referencia || undefined })
      const actualizada = await cambiarEstadoOrden(cobro.id, 'ENTREGADO')
      setOrdenes((actuales) =>
        actuales.map((item) => (item.id === actualizada.id ? actualizada : item)),
      )
      setAviso(`Orden N° ${actualizada.numeroOrden} cobrada y entregada.`)
      setCobro(null)
      setReferencia('')
    } catch (ex) {
      setErrorCobro(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible registrar el cobro')
    }
  }

  const abrirBoleta = async (orden: Orden) => {
    setBoleta(orden)
    setErrorBoleta(null)
    setBoletas([])
    setCargandoBoletas(true)
    try {
      setBoletas(await boletasDeOrden(orden.id))
    } catch (ex) {
      setErrorBoleta(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible consultar las boletas de la orden',
      )
    } finally {
      setCargandoBoletas(false)
    }
  }

  const emitir = async () => {
    if (!boleta) return
    setErrorBoleta(null)
    setEmitiendo(true)
    try {
      const documento = await emitirBoleta(boleta.id)
      setBoletas((actuales) => [documento, ...actuales])
      setAviso(`Boleta folio ${documento.folio} emitida.`)
    } catch (ex) {
      setErrorBoleta(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible emitir la boleta',
      )
    } finally {
      setEmitiendo(false)
    }
  }

  const descargarPdf = async (documentoId: number) => {
    setErrorBoleta(null)
    setDescargandoPdf(documentoId)
    try {
      const { blob, nombre } = await descargarPdfBoleta(documentoId)
      guardarArchivo(blob, nombre)
    } catch (ex) {
      setErrorBoleta(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible descargar el PDF',
      )
    } finally {
      setDescargandoPdf(null)
    }
  }

  const anular = async () => {
    if (!anulando) return
    setErrorAnulacion(null)
    if (!motivoAnulacion.trim()) {
      setErrorAnulacion('Escriba el motivo de la anulación')
      return
    }
    setProcesandoAnulacion(true)
    try {
      const nota = await anularBoleta(anulando.id, motivoAnulacion.trim())
      setBoletas((actuales) => [
        nota,
        ...actuales.map((d) =>
          d.id === anulando.id ? { ...d, estado: 'ANULADO' as const } : d,
        ),
      ])
      setAviso(`Boleta folio ${anulando.folio} anulada con nota de crédito ${nota.folio}.`)
      setAnulando(null)
      setMotivoAnulacion('')
    } catch (ex) {
      setErrorAnulacion(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible anular la boleta',
      )
    } finally {
      setProcesandoAnulacion(false)
    }
  }

  const mensajeWhatsapp = (orden: Orden): string => {    if (orden.estado === 'LISTO_PARA_ENTREGA') {
      return `Hola ${orden.clienteNombre ?? ''}, su pedido está listo para retiro. Saldo pendiente: ${formatoClp(orden.saldoClp)}.`
    }
    if (orden.estado === 'COTIZACION') {
      return `Hola ${orden.clienteNombre ?? ''}, le enviamos su cotización N° ${orden.numeroOrden} por un total de ${formatoClp(orden.totalClp)}.`
    }
    return `Hola ${orden.clienteNombre ?? ''}, su orden N° ${orden.numeroOrden} está en estado ${ETIQUETAS_ESTADO[orden.estado]}.`
  }

  return (
    <div className="grid gap-5">
      <header className="encabezado-pagina">
        <div className="min-w-0">
          <h1 className="titulo-pagina">Tablero de taller</h1>
          <p className="descripcion-pagina">
            Trazabilidad de órdenes, control de saldos y avisos por WhatsApp.
          </p>
        </div>
        <button type="button" className="boton-secundario" onClick={cargar}>
          Actualizar
        </button>
      </header>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {error != null && <MensajeError error={error} onReintentar={cargar} />}
      {cargando && <Cargando texto="Cargando órdenes…" />}

      {!cargando && ordenes.length === 0 && (
        <MensajeVacio>No hay órdenes activas. Confirme una venta desde el mesón.</MensajeVacio>
      )}

      {!cargando && ordenes.length > 0 && (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {COLUMNAS.map((estado) => {
            const lista = porEstado.get(estado) ?? []
            return (
              <section
                key={estado}
                className="flex min-w-[158px] flex-1 basis-0 flex-col rounded-xl bg-slate-200/60 p-2"
              >
                <header className="mb-2 flex items-start justify-between gap-1.5 px-1">
                  <h2 className="flex min-w-0 items-start gap-1.5 text-[11px] font-bold uppercase leading-tight tracking-wide text-slate-600">
                    <span
                      className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ring-2 ${COLORES_ESTADO[estado]}`}
                      aria-hidden
                    />
                    <span className="min-w-0">{ETIQUETAS_ESTADO[estado]}</span>
                  </h2>
                  <span className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    {lista.length}
                  </span>
                </header>

                <div className="grid gap-2">
                  {lista.length === 0 && (
                    <p className="rounded-lg bg-white/60 px-2 py-4 text-center text-xs text-slate-400">
                      Sin órdenes
                    </p>
                  )}

                  {lista.map((orden) => {
                    const siguiente = SIGUIENTE[orden.estado]
                    const wa = enlaceWhatsapp(orden.clienteTelefono, mensajeWhatsapp(orden))
                    const ocupada = procesando === orden.id
                    return (
                      <article key={orden.id} className="rounded-lg bg-white p-3 shadow-sm">
                        <p className="text-sm font-bold text-slate-900">
                          N° {orden.numeroOrden}
                          {orden.folioLibro ? (
                            <span className="ml-1 text-xs font-medium text-slate-500">
                              · folio {orden.folioLibro}
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-600">
                          {orden.clienteNombre}
                        </p>

                        <p className="mt-2 line-clamp-2 text-xs text-slate-500">
                          {orden.items.map((item) => item.descripcion).join(' · ')}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                          <span
                            className={`rounded px-1.5 py-0.5 font-semibold ${
                              orden.atrasada
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {orden.fechaPrometida ? formatoFecha(orden.fechaPrometida) : 'Sin fecha'}
                            {orden.atrasada ? ' · atrasada' : ''}
                          </span>
                          {orden.saldoClp > 0 ? (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-900">
                              Saldo {formatoClp(orden.saldoClp)}
                            </span>
                          ) : (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
                              Pagado
                            </span>
                          )}
                        </div>

                        <div className="mt-3 grid gap-1">
                          {siguiente && (
                            <button
                              type="button"
                              className="rounded-md bg-brand-600 px-2 py-1 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                              disabled={ocupada}
                              onClick={() => void mover(orden, siguiente)}
                            >
                              → {ETIQUETAS_ESTADO[siguiente]}
                            </button>
                          )}
                          <div className="flex flex-wrap gap-1">
                            {/* Una cotizacion no se cobra desde el taller: si el
                                cliente acepta, se confirma la venta en el meson. */}
                            {orden.saldoClp > 0 &&
                              orden.estado !== 'ENTREGADO' &&
                              orden.estado !== 'COTIZACION' && (
                                <button
                                  type="button"
                                  className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                  onClick={() => {
                                    setCobro(orden)
                                    setMonto(orden.saldoClp)
                                    setErrorCobro(null)
                                  }}
                                >
                                  Cobrar saldo
                                </button>
                              )}
                            {wa && (
                              <a
                                className="flex-1 rounded-md border border-emerald-300 px-2 py-1 text-center text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
                                href={wa}
                                target="_blank"
                                rel="noreferrer"
                              >
                                WhatsApp
                              </a>
                            )}
                            {orden.estado === 'COTIZACION' && (
                              <button
                                type="button"
                                className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                onClick={() => setDetalle(orden)}
                              >
                                Ver
                              </button>
                            )}
                            {(orden.estado === 'LISTO_PARA_ENTREGA' ||
                              orden.estado === 'ENTREGADO') && (
                              <button
                                type="button"
                                className="flex-1 rounded-md border border-brand-300 px-2 py-1 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
                                onClick={() => void abrirBoleta(orden)}
                              >
                                Boleta
                              </button>
                            )}
                          </div>

                        </div>
                      </article>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <Modal abierto={cobro !== null} titulo={`Cobrar saldo · Orden N° ${cobro?.numeroOrden ?? ''}`} onCerrar={() => setCobro(null)}>
        {cobro && (
          <div className="grid gap-3">
            <p className="text-sm text-slate-600">
              {cobro.clienteNombre} mantiene un saldo pendiente de{' '}
              <strong>{formatoClp(cobro.saldoClp)}</strong>. Registre el pago para permitir la entrega.
            </p>
            {errorCobro && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {errorCobro}
              </p>
            )}
            <div>
              <label className="etiqueta">Medio de pago</label>
              <select
                className="campo"
                value={medioPago}
                onChange={(evento) => setMedioPago(evento.target.value as MedioPago)}
              >
                {Object.entries(ETIQUETAS_MEDIO_PAGO).map(([valor, etiqueta]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="etiqueta">Monto</label>
              <input
                type="number"
                className="campo"
                value={monto}
                min={1}
                max={cobro.saldoClp}
                onChange={(evento) => setMonto(Number(evento.target.value))}
              />
            </div>
            <div>
              <label className="etiqueta">Referencia / voucher</label>
              <input
                className="campo"
                value={referencia}
                onChange={(evento) => setReferencia(evento.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="boton-secundario" onClick={() => setCobro(null)}>
                Cancelar
              </button>
              <button type="button" className="boton-primario" onClick={cobrar}>
                Cobrar y entregar
              </button>
            </div>
            <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
              La boleta electrónica se emite después del cobro, desde el botón de la orden.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        abierto={boleta !== null}
        titulo={`Boleta electrónica · Orden N° ${boleta?.numeroOrden ?? ''}`}
        onCerrar={() => setBoleta(null)}
      >
        {boleta && (
          <div className="grid gap-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <p className="font-semibold text-slate-900">{boleta.clienteNombre}</p>
              <p className="text-xs text-slate-500">
                Total de la orden: {formatoClp(boleta.totalClp)}
              </p>
            </div>

            {errorBoleta && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {errorBoleta}
              </p>
            )}

            {cargandoBoletas && <p className="text-sm text-slate-500">Consultando boletas…</p>}

            {!cargandoBoletas && boletas.length === 0 && (
              <div className="grid gap-3">
                <p className="text-sm text-slate-600">
                  Esta orden no tiene boleta emitida. La emisión es definitiva: el folio se
                  consume ante el SII y no se puede reutilizar.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    className="boton-secundario"
                    onClick={() => setBoleta(null)}
                  >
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

            {!cargandoBoletas && boletas.length > 0 && (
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
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        className="text-xs font-semibold text-brand-700 hover:underline"
                        onClick={() => void descargarPdf(documento.id)}
                        disabled={descargandoPdf === documento.id}
                      >
                        {descargandoPdf === documento.id ? 'Generando…' : 'Descargar PDF'}
                      </button>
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
                  <button
                    type="button"
                    className="boton-secundario"
                    onClick={() => setBoleta(null)}
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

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

            <div className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <p className="font-semibold text-slate-900">{anulando.receptorNombre}</p>
              <p className="text-xs text-slate-500">
                Total {formatoClp(anulando.totalClp)} · emitida el{' '}
                {formatoFecha(anulando.emitidoEn)}
              </p>
            </div>

            <div>
              <label className="etiqueta" htmlFor="motivo-anulacion">
                Motivo de la anulación
              </label>
              <input
                id="motivo-anulacion"
                className="campo"
                maxLength={200}
                value={motivoAnulacion}
                onChange={(evento) => setMotivoAnulacion(evento.target.value)}
                placeholder="Error en el monto cobrado"
              />
              <p className="mt-1 text-xs text-slate-500">
                Queda registrado en el SII y es visible para el cliente.
              </p>
            </div>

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
                onClick={anular}
                disabled={procesandoAnulacion}
              >
                {procesandoAnulacion ? 'Anulando…' : 'Anular boleta'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        abierto={detalle !== null}
        titulo={`Cotización N° ${detalle?.numeroOrden ?? ''}`}
        onCerrar={() => setDetalle(null)}
      >
        {detalle && (
          <div className="grid gap-4">
            <div className="grid gap-1">
              <p className="text-sm font-semibold text-slate-900">{detalle.clienteNombre}</p>
              {detalle.clienteRut && (
                <p className="text-xs text-slate-500">RUT {detalle.clienteRut}</p>
              )}
              {detalle.clienteTelefono && (
                <p className="text-xs text-slate-500">{detalle.clienteTelefono}</p>
              )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Descripción</th>
                    <th className="text-right">Cant.</th>
                    <th className="text-right">Precio</th>
                    <th className="text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {detalle.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.descripcion}</td>
                      <td className="text-right">{item.cantidad}</td>
                      <td className="text-right">{formatoClp(item.precioUnitarioClp)}</td>
                      <td className="text-right font-semibold">
                        {formatoClp(item.precioUnitarioClp * item.cantidad)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-1 rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span>{formatoClp(detalle.subtotalClp)}</span>
              </div>
              {detalle.descuentoClp > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Descuento</span>
                  <span className="text-rose-700">-{formatoClp(detalle.descuentoClp)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-slate-900">
                <span>Total</span>
                <span>{formatoClp(detalle.totalClp)}</span>
              </div>
            </div>

            <div className="grid gap-1 text-xs text-slate-500">
              <p>
                Creada el {formatoFecha(detalle.creadoEn.slice(0, 10))}
                {detalle.fechaPrometida &&
                  ` · Entrega estimada ${formatoFecha(detalle.fechaPrometida)}`}
              </p>
              {detalle.observaciones && <p>Observaciones: {detalle.observaciones}</p>}
            </div>

            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Esta cotización vence a las 24 horas. Si el cliente acepta, confirme la venta desde el
              mesón para asignar el folio y cobrar el abono.
            </p>

            <div className="flex justify-end">
              <button type="button" className="boton-secundario" onClick={() => setDetalle(null)}>
                Cerrar
              </button>
            </div>
          </div>
        )}
      </Modal>

    </div>
  )
}

export default TallerBoardPage
