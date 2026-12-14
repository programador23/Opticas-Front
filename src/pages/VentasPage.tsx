import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import {
  COLORES_ESTADO,
  ETIQUETAS_ESTADO,
  ETIQUETAS_MEDIO_PAGO,
  formatoClp,
  formatoFecha,
  formatoFechaHora,
} from '../lib/formato'
import { imprimirTicket } from '../lib/ticket'
import type { Orden } from '../lib/tipos'
import { obtenerDisponibilidadBoletas } from '../services/apiDte'
import { ErrorApi } from '../services/clienteHttp'
import { listarVentas } from '../services/apiOptica'

const TAMANO_PAGINA = 20

/**
 * Ventas y abonos: historico de todas las ordenes confirmadas.
 *
 * <p>Es la vista de cobranza. Muestra cuanto se vendio, cuanto se abono y
 * cuanto falta, y permite saltar al tablero de taller para seguir la orden.
 */
const VentasPage = () => {
  const navegar = useNavigate()
  const [parametros, setParametros] = useSearchParams()

  const [texto, setTexto] = useState(parametros.get('texto') ?? '')
  const [busqueda, setBusqueda] = useState(parametros.get('texto') ?? '')
  const [soloConSaldo, setSoloConSaldo] = useState(false)
  const [pagina, setPagina] = useState(0)

  const [datos, setDatos] = useState<Awaited<ReturnType<typeof listarVentas>> | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [detalle, setDetalle] = useState<Orden | null>(null)
  // El boton de comprobante solo existe si la optica activo esa opcion en Ajustes.
  const [comprobanteActivo, setComprobanteActivo] = useState(false)
  const [imprimiendo, setImprimiendo] = useState(false)
  const [errorImpresion, setErrorImpresion] = useState<string | null>(null)

  useEffect(() => {
    obtenerDisponibilidadBoletas()
      .then((estado) => setComprobanteActivo(estado.comprobanteHabilitado === true))
      .catch(() => setComprobanteActivo(false))
  }, [])

  // El buscador global llega con ?texto=: se aplica sin que el usuario
  // tenga que volver a escribirlo.
  useEffect(() => {
    const inicial = parametros.get('texto') ?? ''
    setTexto(inicial)
    setBusqueda(inicial)
  }, [parametros])

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    listarVentas(busqueda || undefined, soloConSaldo, pagina, TAMANO_PAGINA)
      .then(setDatos)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [busqueda, soloConSaldo, pagina])

  useEffect(cargar, [cargar])

  const buscar = () => {
    setPagina(0)
    setBusqueda(texto.trim())
    const siguiente = new URLSearchParams()
    if (texto.trim()) siguiente.set('texto', texto.trim())
    setParametros(siguiente, { replace: true })
  }

  const irATaller = (orden: Orden) => {
    navegar(`/taller?orden=${orden.id}`)
  }

  /** Reimprime el comprobante no fiscal de la venta en la termica. */
  const imprimirComprobante = async (orden: Orden) => {
    setErrorImpresion(null)
    setImprimiendo(true)
    try {
      await imprimirTicket(orden.id)
    } catch (ex) {
      setErrorImpresion(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible imprimir el comprobante',
      )
    } finally {
      setImprimiendo(false)
    }
  }

  const abrirDetalle = (orden: Orden) => {
    setErrorImpresion(null)
    setDetalle(orden)
  }

  const ventas = datos?.contenido ?? []
  const totalPaginas = datos?.totalPaginas ?? 0

  return (
    <div className="grid min-w-0 gap-5">
      <header className="encabezado-pagina">
        <div className="min-w-0">
          <h1 className="titulo-pagina">Ventas y abonos</h1>
          <p className="descripcion-pagina">
            Todas las ventas confirmadas, con lo abonado y el saldo pendiente.
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-[220px] flex-1 gap-1 text-xs font-semibold text-slate-600">
          Buscar
          <input
            type="search"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            onKeyDown={(evento) => {
              if (evento.key === 'Enter') buscar()
            }}
            placeholder="N° de orden, nombre o RUT del cliente"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800"
          />
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={soloConSaldo}
            onChange={(evento) => {
              setSoloConSaldo(evento.target.checked)
              setPagina(0)
            }}
            className="h-4 w-4 rounded border-slate-300"
          />
          Solo con saldo pendiente
        </label>
        <button type="button" className="boton-primario mb-0.5" onClick={buscar}>
          Buscar
        </button>
        {(busqueda || soloConSaldo) && (
          <button
            type="button"
            className="mb-2 text-xs font-semibold text-brand-700 hover:underline"
            onClick={() => {
              setTexto('')
              setBusqueda('')
              setSoloConSaldo(false)
              setPagina(0)
              setParametros({}, { replace: true })
            }}
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {error != null && <MensajeError error={error} onReintentar={cargar} />}
      {cargando && !datos && <Cargando texto="Cargando ventas…" />}

      {!cargando && ventas.length === 0 && (
        <MensajeVacio>
          {busqueda || soloConSaldo ? (
            <>
              <p className="font-semibold text-slate-700">Sin resultados</p>
              <p className="mt-1">Ninguna venta coincide con los filtros aplicados.</p>
            </>
          ) : (
            <>
              <p className="font-semibold text-slate-700">Sin ventas registradas</p>
              <p className="mt-1">Las ventas aparecen aquí al confirmarlas en el mesón.</p>
            </>
          )}
        </MensajeVacio>
      )}

      {ventas.length > 0 && (
        <section className="tarjeta overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Orden</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Abonado</th>
                  <th className="px-4 py-3 text-right">Saldo</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ventas.map((orden) => (
                  <tr key={orden.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      N° {orden.numeroOrden}
                      {orden.folioLibro ? (
                        <span className="block text-xs font-normal text-slate-400">
                          folio {orden.folioLibro}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span className="block text-slate-900">
                        {orden.clienteNombre ?? 'Consumidor final'}
                      </span>
                      <span className="block text-xs text-slate-400">{orden.clienteRut}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`chip ${
                          COLORES_ESTADO[orden.estado] ?? 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ETIQUETAS_ESTADO[orden.estado]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatoClp(orden.totalClp)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatoClp(orden.abonadoClp)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {orden.saldoClp > 0 ? (
                        <span className="font-bold text-amber-700">
                          {formatoClp(orden.saldoClp)}
                        </span>
                      ) : (
                        <span className="font-semibold text-emerald-700">Pagado</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatoFechaHora(orden.creadoEn)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          type="button"
                          className="text-xs font-semibold text-brand-700 hover:underline"
                          onClick={() => abrirDetalle(orden)}
                        >
                          Ver detalle
                        </button>
                        <button
                          type="button"
                          className="text-xs font-semibold text-brand-700 hover:underline"
                          onClick={() => irATaller(orden)}
                        >
                          Abrir en taller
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
                {datos?.totalElementos ?? 0} ventas · página {pagina + 1} de {totalPaginas}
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

      <Modal
        abierto={detalle !== null}
        titulo={`Venta N° ${detalle?.numeroOrden ?? ''}`}
        onCerrar={() => {
          setErrorImpresion(null)
          setDetalle(null)
        }}
      >
        {detalle && (
          <DetalleVenta
            orden={detalle}
            onAbrirEnTaller={() => irATaller(detalle)}
            puedeImprimirComprobante={comprobanteActivo}
            imprimiendo={imprimiendo}
            errorImpresion={errorImpresion}
            onImprimirComprobante={() => void imprimirComprobante(detalle)}
          />
        )}
      </Modal>
    </div>
  )
}

/** Detalle completo de una venta: items, montos y abonos. */
const DetalleVenta = ({
  orden,
  onAbrirEnTaller,
  puedeImprimirComprobante,
  imprimiendo,
  errorImpresion,
  onImprimirComprobante,
}: {
  orden: Orden
  onAbrirEnTaller: () => void
  puedeImprimirComprobante: boolean
  imprimiendo: boolean
  errorImpresion: string | null
  onImprimirComprobante: () => void
}) => (
  <div className="grid gap-4">
    <div className="grid gap-1">
      <p className="text-sm font-semibold text-slate-900">
        {orden.clienteNombre ?? 'Consumidor final'}
      </p>
      {orden.clienteRut && <p className="text-xs text-slate-500">RUT {orden.clienteRut}</p>}
      {orden.clienteTelefono && (
        <p className="text-xs text-slate-500">{orden.clienteTelefono}</p>
      )}
      <p className="mt-1 text-xs text-slate-500">
        Estado: {ETIQUETAS_ESTADO[orden.estado]}
        {orden.fechaPrometida && ` · Entrega ${formatoFecha(orden.fechaPrometida)}`}
      </p>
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
          {orden.items.map((item) => (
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
        <span>{formatoClp(orden.subtotalClp)}</span>
      </div>
      {orden.descuentoClp > 0 && (
        <div className="flex justify-between">
          <span className="text-slate-600">Descuento</span>
          <span className="text-rose-700">-{formatoClp(orden.descuentoClp)}</span>
        </div>
      )}
      <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-slate-900">
        <span>Total</span>
        <span>{formatoClp(orden.totalClp)}</span>
      </div>
      <div className="flex justify-between text-slate-600">
        <span>Abonado</span>
        <span>{formatoClp(orden.abonadoClp)}</span>
      </div>
      <div className="flex justify-between font-bold">
        <span className={orden.saldoClp > 0 ? 'text-amber-700' : 'text-emerald-700'}>
          {orden.saldoClp > 0 ? 'Saldo pendiente' : 'Pagado'}
        </span>
        <span className={orden.saldoClp > 0 ? 'text-amber-700' : 'text-emerald-700'}>
          {formatoClp(orden.saldoClp)}
        </span>
      </div>
    </div>

    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
        Abonos registrados
      </p>
      {orden.pagos.length === 0 ? (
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
              {orden.pagos.map((pago) => (
                <tr key={pago.id}>
                  <td className="text-xs">{formatoFechaHora(pago.registradoEn)}</td>
                  <td>{ETIQUETAS_MEDIO_PAGO[pago.medioPago]}</td>
                  <td className="text-xs text-slate-500">{pago.referencia ?? '—'}</td>
                  <td className="text-right font-semibold">{formatoClp(pago.montoClp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>

    {orden.observaciones && (
      <p className="text-xs text-slate-500">Observaciones: {orden.observaciones}</p>
    )}

    {errorImpresion && (
      <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
        {errorImpresion}
      </p>
    )}

    <div className="flex flex-wrap items-center justify-end gap-2">
      {puedeImprimirComprobante && (
        <button
          type="button"
          className="boton-secundario"
          onClick={onImprimirComprobante}
          disabled={imprimiendo}
          title="Imprimir el comprobante no fiscal en la térmica"
        >
          {imprimiendo ? 'Preparando…' : 'Imprimir comprobante'}
        </button>
      )}
      <button type="button" className="boton-primario" onClick={onAbrirEnTaller}>
        Abrir en taller
      </button>
    </div>
  </div>
)

export default VentasPage
