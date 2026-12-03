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
import { ErrorApi } from '../services/clienteHttp'

const COLUMNAS: EstadoOrden[] = [
  'COTIZACION',
  'EN_LABORATORIO',
  'EN_BISELADO',
  'LISTO_PARA_ENTREGA',
  'ENTREGADO',
]

const SIGUIENTE: Partial<Record<EstadoOrden, EstadoOrden>> = {
  COTIZACION: 'EN_LABORATORIO',
  EN_LABORATORIO: 'EN_BISELADO',
  EN_BISELADO: 'LISTO_PARA_ENTREGA',
  LISTO_PARA_ENTREGA: 'ENTREGADO',
}

const TallerBoardPage = () => {
  const [ordenes, setOrdenes] = useState<Orden[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [procesando, setProcesando] = useState<number | null>(null)

  const [cobro, setCobro] = useState<Orden | null>(null)
  const [medioPago, setMedioPago] = useState<MedioPago>('EFECTIVO')
  const [monto, setMonto] = useState(0)
  const [referencia, setReferencia] = useState('')
  const [errorCobro, setErrorCobro] = useState<string | null>(null)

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

  const mensajeWhatsapp = (orden: Orden): string => {
    if (orden.estado === 'LISTO_PARA_ENTREGA') {
      return `Hola ${orden.clienteNombre ?? ''}, su pedido de ${orden.clienteNombre ? 'óptica' : ''} está listo para retiro. Saldo pendiente: ${formatoClp(orden.saldoClp)}.`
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
                              disabled={procesando === orden.id}
                              onClick={() => void mover(orden, siguiente)}
                            >
                              → {ETIQUETAS_ESTADO[siguiente]}
                            </button>
                          )}
                          <div className="flex flex-wrap gap-1">
                            {orden.saldoClp > 0 && orden.estado !== 'ENTREGADO' && (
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
          </div>
        )}
      </Modal>
    </div>
  )
}

export default TallerBoardPage
