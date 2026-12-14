import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import {
  COLORES_ESTADO,
  ETIQUETAS_ESTADO,
  ETIQUETAS_MEDIO_PAGO,
  enlaceWhatsapp,
  formatoClp,
  formatoFecha,
  formatoFechaHora,
} from '../lib/formato'
import type { EstadoOrden, MedioPago, Orden } from '../lib/tipos'
import { cambiarEstadoOrden, obtenerOrden, registrarPago, tableroTaller } from '../services/apiOptica'
import { ErrorApi } from '../services/clienteHttp'
import ModalBoleta from '../components/ModalBoleta'
import { emitirBoleta, obtenerDisponibilidadBoletas } from '../services/apiDte'
import { impresionAutomaticaActiva, imprimirTicket } from '../lib/ticket'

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
  const [parametros] = useSearchParams()
  const [ordenes, setOrdenes] = useState<Orden[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [procesando, setProcesando] = useState<number | null>(null)
  const [busqueda, setBusqueda] = useState('')

  const [detalle, setDetalle] = useState<Orden | null>(null)
  const [medioPago, setMedioPago] = useState<MedioPago>('EFECTIVO')
  const [monto, setMonto] = useState(0)
  const [referencia, setReferencia] = useState('')
  const [errorCobro, setErrorCobro] = useState<string | null>(null)
  const [errorEmision, setErrorEmision] = useState<string | null>(null)
  const [cobrando, setCobrando] = useState(false)

  const [boleta, setBoleta] = useState<Orden | null>(null)
  const [boletasActivas, setBoletasActivas] = useState(false)

  // El boton de boleta solo existe si la optica activo el modulo en Ajustes.
  useEffect(() => {
    obtenerDisponibilidadBoletas()
      .then((estado) => setBoletasActivas(estado.habilitadas === true))
      .catch(() => setBoletasActivas(false))
  }, [])

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    tableroTaller()
      .then(setOrdenes)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [])

  useEffect(cargar, [cargar])

  // El buscador global y el boton "Abrir en taller" de Ventas llegan con
  // ?orden=<id>: se abre el detalle de esa orden, que es donde vive el cobro.
  //
  // No alcanza con buscarla en el tablero: ese listado excluye las entregadas
  // y las anuladas, asi que una venta cerrada nunca apareceria. Si no esta en
  // el tablero se pide por id.
  const ordenAbierta = useRef<string | null>(null)
  useEffect(() => {
    const id = parametros.get('orden')
    if (!id || ordenAbierta.current === id) return

    const enTablero = ordenes.find((orden) => String(orden.id) === id)
    if (enTablero) {
      ordenAbierta.current = id
      abrirDetalle(enTablero)
      return
    }
    // El tablero ya cargo y la orden no esta: se busca aparte.
    if (cargando) return
    ordenAbierta.current = id
    obtenerOrden(Number(id))
      .then(abrirDetalle)
      .catch(() => setError(new Error('No se encontró la orden solicitada')))
  }, [parametros, ordenes, cargando])

  /** Filtra las tarjetas por numero de orden, cliente o descripcion. */
  const filtradas = useMemo(() => {
    const limpio = busqueda.trim().toLowerCase()
    if (!limpio) return ordenes
    return ordenes.filter((orden) => {
      const texto = [
        String(orden.numeroOrden),
        orden.clienteNombre ?? '',
        orden.clienteRut ?? '',
        ...orden.items.map((item) => item.descripcion),
      ]
        .join(' ')
        .toLowerCase()
      return texto.includes(limpio)
    })
  }, [ordenes, busqueda])

  const porEstado = useMemo(() => {
    const mapa = new Map<EstadoOrden, Orden[]>()
    COLUMNAS.forEach((estado) => mapa.set(estado, []))
    filtradas.forEach((orden) => {
      const lista = mapa.get(orden.estado)
      if (lista) lista.push(orden)
    })
    return mapa
  }, [filtradas])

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
        // No se puede entregar con saldo: se abre el detalle, que es donde
        // vive el formulario de cobro.
        abrirDetalle(orden)
        setErrorCobro(ex.mensaje)
      } else {
        setError(ex)
      }
    } finally {
      setProcesando(null)
    }
  }

  /**
   * Registra el pago del saldo.
   *
   * <p>El cambio de estado depende de donde este la orden:
   * <ul>
   *   <li><b>LISTO_PARA_ENTREGA</b>: el cobro cierra la venta, asi que la
   *       entrega en el mismo paso ("Cobrar y entregar").</li>
   *   <li><b>Estados anteriores</b>: solo registra el abono ("Cobrar"). La
   *       orden sigue su curso en el taller; adelantarla a ENTREGADO saltaria
   *       la produccion y el cliente aun no tiene sus lentes.</li>
   * </ul>
   */
  const cobrar = async () => {
    if (!detalle) return
    setErrorCobro(null)
    setErrorEmision(null)
    setCobrando(true)
    const entrega = detalle.estado === 'LISTO_PARA_ENTREGA'
    try {
      const conPago = await registrarPago(detalle.id, {
        medioPago,
        montoClp: monto,
        referencia: referencia || undefined,
      })

      // La entrega solo procede si el pago cerro el saldo. Un abono parcial
      // sobre una orden lista para entrega deja saldo, y el backend rechaza
      // el cambio a ENTREGADO: si se intentara igual, el pago ya registrado
      // quedaria con un error que invita a reintentar y cobrar dos veces.
      const puedeEntregar = entrega && conPago.saldoClp <= 0
      const actualizada = puedeEntregar
        ? await cambiarEstadoOrden(detalle.id, 'ENTREGADO')
        : conPago

      setOrdenes((actuales) =>
        actuales.map((item) => (item.id === actualizada.id ? actualizada : item)),
      )
      setMonto(actualizada.saldoClp)
      setReferencia('')
      setAviso(
        puedeEntregar
          ? `Orden N° ${actualizada.numeroOrden} cobrada y entregada.`
          : `Abono registrado en la orden N° ${actualizada.numeroOrden}. ` +
              `Saldo pendiente: ${formatoClp(actualizada.saldoClp)}.`,
      )

      // Si queda saldo el detalle sigue abierto para cobrar el resto; si la
      // orden quedo cerrada no hay nada mas que hacer y se cierra.
      if (actualizada.saldoClp <= 0) {
        setDetalle(null)
      } else {
        setDetalle(actualizada)
      }

      // El cobro que cierra el saldo es la venta completa: corresponde emitir
      // la boleta electronica, igual que en el meson. Un abono parcial no la
      // emite, porque el SII exige el total pagado.
      await emitirBoletaSiCorresponde(actualizada)
    } catch (ex) {
      setErrorCobro(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible registrar el cobro')
    } finally {
      setCobrando(false)
    }
  }

  /**
   * Emite la boleta electronica cuando el cobro cierra la venta.
   *
   * <p>Solo aplica si la optica tiene las boletas activas y el saldo quedo en
   * cero. La emision es una obligacion tributaria, asi que ocurre aunque la
   * impresion automatica este apagada; ese interruptor decide unicamente si el
   * ticket sale por la termica en ese momento.
   *
   * <p>Si la emision falla, la venta ya quedo registrada y cobrada: se avisa
   * sin revertir nada, y la boleta se puede emitir despues desde Boletas.
   */
  const emitirBoletaSiCorresponde = async (orden: Orden) => {
    if (!boletasActivas || orden.saldoClp > 0) return
    try {
      const documento = await emitirBoleta(orden.id)
      if (impresionAutomaticaActiva()) {
        try {
          await imprimirTicket(orden.id, documento.id)
        } catch {
          setAviso(
            `Orden N° ${orden.numeroOrden} cobrada. Boleta folio ${documento.folio} ` +
              'emitida, pero no se pudo imprimir. Use el botón Imprimir en Boletas.',
          )
          return
        }
      }
      setAviso(
        `Orden N° ${orden.numeroOrden} cobrada y entregada. ` +
          `Boleta folio ${documento.folio} emitida y enviada al SII.`,
      )
    } catch (ex) {
      const motivo = ex instanceof ErrorApi ? ex.mensaje : 'no fue posible emitir la boleta'
      // El formulario de cobro desaparece al quedar el saldo en cero, asi que
      // el error se muestra en el aviso de la pagina y no dentro del modal.
      setErrorEmision(
        `El cobro quedó registrado, pero no se pudo emitir la boleta: ${motivo} ` +
          'Puede emitirla desde Boletas.',
      )
    }
  }

  /** Abre el detalle y prepara el cobro con el saldo pendiente. */
  const abrirDetalle = (orden: Orden) => {
    setDetalle(orden)
    setMonto(orden.saldoClp)
    setReferencia('')
    setErrorCobro(null)
  }

  const mensajeWhatsapp = (orden: Orden): string => {
    if (orden.estado === 'LISTO_PARA_ENTREGA') {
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
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar orden, cliente o producto…"
            className="w-56 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            aria-label="Buscar en el tablero"
          />
          <button type="button" className="boton-secundario" onClick={cargar}>
            Actualizar
          </button>
        </div>
      </header>

      {busqueda.trim() && (
        <p className="text-xs text-slate-500">
          {filtradas.length} de {ordenes.length} órdenes coinciden con «{busqueda.trim()}».
        </p>
      )}

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {errorEmision && <Aviso tipo="alerta">{errorEmision}</Aviso>}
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
                          {orden.clienteNombre ?? 'Consumidor final'}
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
                            <button
                              type="button"
                              className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                              onClick={() => abrirDetalle(orden)}
                            >
                              Ver detalle
                            </button>
                            {boletasActivas &&
                              orden.saldoClp <= 0 &&
                              (orden.estado === 'LISTO_PARA_ENTREGA' ||
                                orden.estado === 'ENTREGADO') && (
                                <button
                                  type="button"
                                  className="flex-1 rounded-md border border-brand-300 px-2 py-1 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
                                  onClick={() => setBoleta(orden)}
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

      <ModalBoleta
        ordenId={boleta?.id ?? null}
        numeroOrden={boleta?.numeroOrden ?? null}
        clienteNombre={boleta?.clienteNombre ?? null}
        totalClp={boleta?.totalClp ?? 0}
        onCerrar={() => setBoleta(null)}
        onAviso={(mensaje) => {
          setBoleta(null)
          setAviso(mensaje)
        }}
      />

      <Modal
        abierto={detalle !== null}
        titulo={`Orden N° ${detalle?.numeroOrden ?? ''}`}
        onCerrar={() => setDetalle(null)}
      >
        {detalle && (
          <div className="grid gap-4">
            <div className="grid gap-1">
              <p className="text-sm font-semibold text-slate-900">
                {detalle.clienteNombre ?? 'Consumidor final'}
              </p>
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
              <div className="flex justify-between text-slate-600">
                <span>Abonado</span>
                <span>{formatoClp(detalle.abonadoClp)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span className={detalle.saldoClp > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                  {detalle.saldoClp > 0 ? 'Saldo pendiente' : 'Pagado'}
                </span>
                <span className={detalle.saldoClp > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                  {formatoClp(detalle.saldoClp)}
                </span>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Abonos registrados
              </p>
              {detalle.pagos.length === 0 ? (
                <p className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-500">
                  Sin abonos registrados.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="tabla">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Medio</th>
                        <th>Referencia</th>
                        <th className="text-right">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detalle.pagos.map((pago) => (
                        <tr key={pago.id}>
                          <td className="text-xs">{formatoFechaHora(pago.registradoEn)}</td>
                          <td>{ETIQUETAS_MEDIO_PAGO[pago.medioPago]}</td>
                          <td className="text-xs text-slate-500">{pago.referencia ?? '—'}</td>
                          <td className="text-right font-semibold">
                            {formatoClp(pago.montoClp)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* El cobro vive dentro del detalle: el usuario ya esta mirando la
                venta y no tiene que volver a la tarjeta para cerrarla. */}
            {detalle.saldoClp > 0 && detalle.estado !== 'COTIZACION' && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-900">
                  Cobrar saldo pendiente
                </p>
                <p className="mt-0.5 text-xs text-amber-800">
                  {detalle.estado === 'LISTO_PARA_ENTREGA'
                    ? 'Registra el pago y entrega la orden en un solo paso.'
                    : 'Registra el abono. La orden sigue su curso en el taller.'}
                  {boletasActivas && (
                    <>
                      {' '}
                      Si el pago cubre el total, se emite la boleta electrónica.
                    </>
                  )}
                </p>

                <div className="mt-3 grid gap-2">
                  <label className="grid gap-1 text-xs font-semibold text-amber-900">
                    Medio de pago
                    <select
                      className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-normal text-slate-800"
                      value={medioPago}
                      onChange={(evento) => setMedioPago(evento.target.value as MedioPago)}
                    >
                      {Object.entries(ETIQUETAS_MEDIO_PAGO).map(([valor, etiqueta]) => (
                        <option key={valor} value={valor}>
                          {etiqueta}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-1 text-xs font-semibold text-amber-900">
                    Monto a cobrar
                    <input
                      type="number"
                      className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-normal text-slate-800"
                      value={monto}
                      min={1}
                      max={detalle.saldoClp}
                      onChange={(evento) => setMonto(Number(evento.target.value))}
                    />
                  </label>

                  <label className="grid gap-1 text-xs font-semibold text-amber-900">
                    Referencia / voucher (opcional)
                    <input
                      className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-normal text-slate-800"
                      value={referencia}
                      onChange={(evento) => setReferencia(evento.target.value)}
                      placeholder="Ej: voucher 1234"
                    />
                  </label>

                  {errorCobro && (
                    <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      {errorCobro}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="boton-primario"
                      onClick={() => void cobrar()}
                      disabled={cobrando || monto <= 0 || monto > detalle.saldoClp}
                    >
                      {cobrando
                        ? 'Cobrando…'
                        : detalle.estado === 'LISTO_PARA_ENTREGA'
                          ? 'Cobrar y entregar'
                          : 'Cobrar'}
                    </button>
                    <button
                      type="button"
                      className="boton-secundario"
                      onClick={() => setMonto(detalle.saldoClp)}
                      disabled={monto === detalle.saldoClp}
                    >
                      Cobrar todo el saldo
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="grid gap-1 text-xs text-slate-500">
              <p>
                Creada el {formatoFecha(detalle.creadoEn.slice(0, 10))}
                {detalle.fechaPrometida &&
                  ` · Entrega estimada ${formatoFecha(detalle.fechaPrometida)}`}
              </p>
              {detalle.observaciones && <p>Observaciones: {detalle.observaciones}</p>}
            </div>

            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {detalle.estado === 'COTIZACION'
                ? 'Esta cotización vence a las 24 horas. Si el cliente acepta, confirme la venta desde el mesón para asignar el folio y cobrar el abono.'
                : 'La boleta electrónica se emite al pagar el total. Mientras haya saldo, el respaldo es el comprobante de abono.'}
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
