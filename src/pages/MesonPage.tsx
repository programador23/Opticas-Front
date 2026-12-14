import { useEffect, useMemo, useState } from 'react'
import { useAtajos } from '../lib/useAtajos'
import BuscadorCliente from '../components/BuscadorCliente'
import type { ClienteSeleccionado } from '../components/BuscadorCliente'
import RecetaForm from '../components/RecetaForm'
import { Aviso, Cargando, MensajeError } from '../components/Comunes'
import { emitirBoleta, obtenerDisponibilidadBoletas } from '../services/apiDte'
import { impresionAutomaticaActiva, imprimirTicket } from '../lib/ticket'
import { IconoBasura } from '../components/Iconos'
import { formatoClp, hoyIso } from '../lib/formato'
import { validarReceta } from '../lib/receta'
import type {
  ItemSolicitud,
  MedioPago,
  Orden,
  Producto,
  Receta,
  RecetaSolicitud,
  SolicitudOrden,
  TipoItemOrden,
} from '../lib/tipos'
import { recetasVigentesCliente } from '../services/apiClientes'
import {
  confirmarOrden,
  cotizarOrden,
  productosDisponibles,
} from '../services/apiOptica'
import { ErrorApi } from '../services/clienteHttp'

interface LineaSeleccionada {
  clave: string
  productoId: number | null
  tipo: TipoItemOrden
  descripcion: string
  cantidad: number
  precioUnitarioClp: number
  costoUnitarioClp: number
  bajoPedido?: boolean
}

const MEDIOS: { valor: MedioPago; etiqueta: string }[] = [
  { valor: 'EFECTIVO', etiqueta: 'Efectivo' },
  { valor: 'TARJETA', etiqueta: 'Tarjeta' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
]

const MesonPage = () => {
  const [cliente, setCliente] = useState<ClienteSeleccionado | null>(null)
  const [recetas, setRecetas] = useState<Receta[]>([])
  const [recetaExistente, setRecetaExistente] = useState<Receta | null>(null)
  const [recetaNueva, setRecetaNueva] = useState<RecetaSolicitud | null>(null)

  const [armazones, setArmazones] = useState<Producto[]>([])
  const [cristales, setCristales] = useState<Producto[]>([])
  const [cargandoCatalogo, setCargandoCatalogo] = useState(true)
  const [errorCatalogo, setErrorCatalogo] = useState<unknown>(null)

  const [lineas, setLineas] = useState<LineaSeleccionada[]>([])
  const [armazonPropio, setArmazonPropio] = useState(false)
  const [descuento, setDescuento] = useState(0)
  const [fechaPrometida, setFechaPrometida] = useState('')
  const [observaciones, setObservaciones] = useState('')

  const [armazonPedido, setArmazonPedido] = useState({
    descripcion: '',
    precio: 0,
    costo: 0,
  })

  const [cristalLaboratorio, setCristalLaboratorio] = useState({
    descripcion: '',
    precio: 0,
    costo: 0,
  })

  const [pagos, setPagos] = useState<{ medioPago: MedioPago; montoClp: number; referencia: string }[]>([])
  const [medioPago, setMedioPago] = useState<MedioPago>('EFECTIVO')
  const [montoAbono, setMontoAbono] = useState(0)
  const [referencia, setReferencia] = useState('')

  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errorAbono, setErrorAbono] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)
  const [boletasActivas, setBoletasActivas] = useState(false)
  const [comprobanteActivo, setComprobanteActivo] = useState(true)

  useEffect(() => {
    obtenerDisponibilidadBoletas()
        .then((estado) => {
          setBoletasActivas(estado.habilitadas === true)
          setComprobanteActivo(estado.comprobanteHabilitado === true)
        })
        .catch(() => {
          setBoletasActivas(false)
          setComprobanteActivo(true)
        })
  }, [])

  const cargarCatalogo = () => {
    setCargandoCatalogo(true)
    setErrorCatalogo(null)
    Promise.all([productosDisponibles('ARMAZON'), productosDisponibles('CRISTAL_STOCK')])
      .then(([listaArmazones, listaCristales]) => {
        setArmazones(listaArmazones)
        setCristales(listaCristales)
      })
      .catch((ex) => setErrorCatalogo(ex))
      .finally(() => setCargandoCatalogo(false))
  }

  useEffect(cargarCatalogo, [])

  useEffect(() => {
    if (!cliente) {
      setRecetas([])
      setRecetaExistente(null)
      setRecetaNueva(null)
      return
    }
    recetasVigentesCliente(cliente.id)
      .then((lista) => {
        setRecetas(lista)
        if (lista.length === 1) {
          setRecetaExistente(lista[0])
        }
      })
      .catch(() => setRecetas([]))
  }, [cliente])

  const subtotal = useMemo(
    () => lineas.reduce((suma, linea) => suma + linea.precioUnitarioClp * linea.cantidad, 0),
    [lineas],
  )
  const total = Math.max(subtotal - descuento, 0)
  const abonado = pagos.reduce((suma, pago) => suma + pago.montoClp, 0)
  const saldo = Math.max(total - abonado, 0)

  const agregarProducto = (producto: Producto, tipo: TipoItemOrden) => {
    setLineas((actuales) => {
      const existente = actuales.find((linea) => linea.productoId === producto.id)
      if (existente) {
        return actuales.map((linea) =>
          linea.productoId === producto.id
            ? { ...linea, cantidad: linea.cantidad + 1 }
            : linea,
        )
      }
      return [
        ...actuales,
        {
          clave: `p-${producto.id}`,
          productoId: producto.id,
          tipo,
          descripcion: producto.descripcion,
          cantidad: 1,
          precioUnitarioClp: producto.precioVentaClp,
          costoUnitarioClp: producto.costoClp,
        },
      ]
    })
  }

  const agregarArmazonSinStock = (producto: Producto) => {
    setError(null)
    setLineas((actuales) => [
      ...actuales,
      {
        clave: `ap-${producto.id}-${Date.now()}`,
        productoId: null,
        tipo: 'ARMAZON',
        descripcion: producto.descripcion,
        cantidad: 1,
        precioUnitarioClp: producto.precioVentaClp,
        costoUnitarioClp: producto.costoClp,
        bajoPedido: true,
      },
    ])
  }

  const agregarArmazonBajoPedido = () => {
    if (!armazonPedido.descripcion.trim() || armazonPedido.precio <= 0) {
      setError('Indique la descripción y el precio del armazón bajo pedido')
      return
    }
    setError(null)
    setLineas((actuales) => [
      ...actuales,
      {
        clave: `ap-${Date.now()}`,
        productoId: null,
        tipo: 'ARMAZON',
        descripcion: armazonPedido.descripcion.trim(),
        cantidad: 1,
        precioUnitarioClp: armazonPedido.precio,
        costoUnitarioClp: armazonPedido.costo,
        bajoPedido: true,
      },
    ])
    setArmazonPedido({ descripcion: '', precio: 0, costo: 0 })
  }

  const agregarLaboratorio = () => {
    if (!cristalLaboratorio.descripcion.trim() || cristalLaboratorio.precio <= 0) {
      setError('Indique la descripción y el precio del cristal a laboratorio')
      return
    }
    setError(null)
    setLineas((actuales) => [
      ...actuales,
      {
        clave: `lab-${Date.now()}`,
        productoId: null,
        tipo: 'CRISTAL_LABORATORIO',
        descripcion: cristalLaboratorio.descripcion.trim(),
        cantidad: 1,
        precioUnitarioClp: cristalLaboratorio.precio,
        costoUnitarioClp: cristalLaboratorio.costo,
      },
    ])
    setCristalLaboratorio({ descripcion: '', precio: 0, costo: 0 })
  }

  const cambiarCantidad = (clave: string, cantidad: number) => {
    if (cantidad < 1) {
      setLineas((actuales) => actuales.filter((linea) => linea.clave !== clave))
      return
    }
    setLineas((actuales) =>
      actuales.map((linea) => (linea.clave === clave ? { ...linea, cantidad } : linea)),
    )
  }

  const agregarPago = () => {
    if (montoAbono <= 0) {
      setErrorAbono('El monto del abono debe ser mayor a cero')
      return
    }
    if (abonado + montoAbono > total) {
      setErrorAbono(
        `El abono supera el saldo pendiente de ${formatoClp(saldo)}`,
      )
      return
    }
    setErrorAbono(null)
    setPagos((actuales) => [...actuales, { medioPago, montoClp: montoAbono, referencia }])
    setMontoAbono(0)
    setReferencia('')
  }

  const construirSolicitud = (): SolicitudOrden | null => {
    if (!cliente) {
      setError('Seleccione o cree el cliente antes de continuar')
      return null
    }
    if (lineas.length === 0) {
      setError('Agregue al menos un armazón, cristal o servicio')
      return null
    }
    if (!recetaExistente && !recetaNueva) {
      setError('Debe cargar una receta vigente o ingresar una nueva prescripción')
      return null
    }
    if (recetaNueva && !recetaNueva.profesionalNombre.trim()) {
      setError('Indique el profesional emisor de la receta')
      return null
    }
    if (recetaNueva) {
      const erroresReceta = validarReceta({
        od: {
          esfera: recetaNueva.odEsfera ?? null,
          cilindro: recetaNueva.odCilindro ?? null,
          eje: recetaNueva.odEje ?? null,
          adicion: recetaNueva.odAdicion ?? null,
          dp: recetaNueva.odDp ?? null,
          altura: recetaNueva.odAltura ?? null,
        },
        oi: {
          esfera: recetaNueva.oiEsfera ?? null,
          cilindro: recetaNueva.oiCilindro ?? null,
          eje: recetaNueva.oiEje ?? null,
          adicion: recetaNueva.oiAdicion ?? null,
          dp: recetaNueva.oiDp ?? null,
          altura: recetaNueva.oiAltura ?? null,
        },
      })
      if (erroresReceta.length > 0) {
        setError(`Revise la prescripción: ${erroresReceta[0]}`)
        return null
      }
    }
    // Los abonos se validan contra el total vigente: si despues de agregarlos
    // se sube el descuento, el total baja y los abonos pasan a superarlo. El
    // backend lo rechaza al confirmar, asi que se avisa antes de enviar.
    if (abonado > total) {
      setError(
        `Los abonos (${formatoClp(abonado)}) superan el total de la venta ` +
          `(${formatoClp(total)}). Ajuste el descuento o quite un abono.`,
      )
      return null
    }
    setError(null)

    const items: ItemSolicitud[] = lineas.map((linea) => ({
      productoId: linea.productoId,
      tipo: linea.tipo,
      descripcion: linea.descripcion,
      cantidad: linea.cantidad,
      precioUnitarioClp: linea.precioUnitarioClp,
      costoUnitarioClp: linea.costoUnitarioClp,
    }))

    return {
      clienteId: cliente.id,
      recetaId: recetaExistente?.id ?? null,
      receta: recetaNueva ?? null,
      fechaPrometida: fechaPrometida || null,
      observaciones: observaciones || null,
      armazonPropio,
      descuentoClp: descuento,
      items,
      pagos: pagos.map((pago) => ({
        medioPago: pago.medioPago,
        montoClp: pago.montoClp,
        referencia: pago.referencia || undefined,
      })),
    }
  }

  // Ctrl+Enter confirma la venta sin soltar el teclado; Ctrl+N limpia la
  // pantalla para atender al siguiente cliente.
  useAtajos([
    { tecla: 'enter', ctrl: true, permitirEnCampos: true, accion: () => void guardar('confirmar') },
    {
      tecla: 'n',
      ctrl: true,
      accion: () => {
        setCliente(null)
        setLineas([])
        setPagos([])
        setDescuento(0)
        setObservaciones('')
        setFechaPrometida('')
        setRecetaNueva(null)
        setRecetaExistente(null)
        setExito(null)
        setError(null)
      },
    },
  ])

  /**
   * Respalda la venta recien confirmada con el documento que corresponda.
   *
   * <p>La regla depende del estado de pago, no de un interruptor:
   * <ul>
   *   <li><b>Pago total</b>: se emite la boleta electronica si la optica la
   *       tiene activa. Es una obligacion tributaria, asi que ocurre aunque el
   *       interruptor de impresion este apagado; ese interruptor decide solo si
   *       sale por la termica en ese momento.</li>
   *   <li><b>Abono parcial</b>: no se puede emitir boleta, porque el SII exige
   *       el total pagado. Se imprime el comprobante no fiscal, que sirve de
   *       respaldo del abono y muestra el saldo pendiente.</li>
   * </ul>
   *
   * <p>Si la emision de la boleta falla y el comprobante esta activo, se
   * imprime el comprobante para que el cliente se vaya con un respaldo del
   * pago; la boleta se puede emitir despues desde el listado.
   */
  const imprimirTicketDeVenta = async (orden: Orden) => {
    const imprimir = impresionAutomaticaActiva()
    const pagoCompleto = orden.saldoClp <= 0

    if (boletasActivas && pagoCompleto) {
      try {
        const documento = await emitirBoleta(orden.id)
        if (imprimir) {
          try {
            await imprimirTicket(orden.id, documento.id)
          } catch {
            setError(
              `Boleta folio ${documento.folio} emitida, pero no se pudo imprimir. ` +
                'Use el botón Imprimir en Boletas para reintentar.',
            )
            return
          }
        }
        setExito(
          `Venta confirmada: orden N° ${orden.numeroOrden}. ` +
            `Boleta folio ${documento.folio} emitida y enviada al SII.`,
        )
        return
      } catch (ex) {
        const motivo =
          ex instanceof ErrorApi ? ex.mensaje : 'no fue posible emitir la boleta'
        // El mensaje se arma despues de intentar el comprobante: si se anunciara
        // antes, diria que se imprimio algo que todavia no salio.
        if (!imprimir || !comprobanteActivo) {
          setError(`La venta quedó registrada, pero ${motivo}. Emita la boleta desde Boletas.`)
          return
        }
        try {
          await imprimirTicket(orden.id)
          setError(
            `La venta quedó registrada, pero ${motivo}. ` +
              'Se imprimió un comprobante no fiscal; emita la boleta desde Boletas.',
          )
        } catch {
          setError(
            `La venta quedó registrada, pero ${motivo} y tampoco se pudo imprimir ` +
              'el comprobante. Emita la boleta desde Boletas.',
          )
        }
        return
      }
    }

    // Abono parcial, o boletas desactivadas: el respaldo es el comprobante, y
    // solo si el dueno lo dejo activo.
    if (!imprimir || !comprobanteActivo) return
    try {
      await imprimirTicket(orden.id)
      if (!pagoCompleto) {
        setExito(
          `Abono registrado en la orden N° ${orden.numeroOrden}. ` +
            `Saldo pendiente: ${formatoClp(orden.saldoClp)}. ` +
            'Se imprimió el comprobante del abono.',
        )
      }
    } catch {
      setError('La venta quedó registrada, pero no se pudo imprimir el comprobante.')
    }
  }

  const guardar = async (tipo: 'cotizacion' | 'confirmar') => {
    const solicitud = construirSolicitud()
    if (!solicitud) return

    setEnviando(true)
    setExito(null)
    try {
      const orden =
        tipo === 'cotizacion' ? await cotizarOrden(solicitud) : await confirmarOrden(solicitud)
      if (tipo === 'cotizacion') {
        setExito(
          `Cotización N° ${orden.numeroOrden} guardada (sin descontar stock ni folio).`,
        )
      } else {
        setExito(
          `Venta confirmada: orden N° ${orden.numeroOrden} con folio MINSAL ${orden.folioLibro ?? '—'}. Saldo: ${formatoClp(orden.saldoClp)}`,
        )
        // El ticket se imprime al cobrar, no al entregar. La boleta se emite
        // aqui mismo cuando la optica la tiene configurada.
        await imprimirTicketDeVenta(orden)
      }
      setLineas([])
      setPagos([])
      setDescuento(0)
      setObservaciones('')
      setFechaPrometida('')
      setArmazonPropio(false)
      setRecetaNueva(null)
      setRecetaExistente(null)
      setCliente(null)
      cargarCatalogo()
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible guardar la orden')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="grid min-w-0 gap-5">
      <header className="border-b border-slate-200 pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-700">
          Atención en tienda
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Mesón</h1>
        <p className="mt-1 text-sm text-slate-500">
          Arma el pedido, valida la receta y registra el pago desde una sola pantalla.
        </p>
      </header>

      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      {error && <Aviso tipo="alerta">{error}</Aviso>}

      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid min-w-0 gap-5">
          {/* Bloque 1: cliente y receta */}
          <section className="tarjeta min-w-0 rounded-2xl p-4 sm:p-5">
            <h2 className="mb-4 flex items-center gap-3 text-base font-semibold text-slate-900">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700 ring-1 ring-brand-100">
                1
              </span>
              Cliente y receta
            </h2>
            <BuscadorCliente
              cliente={cliente}
              onSeleccionar={(seleccionado) => {
                setCliente(seleccionado)
                setRecetaExistente(null)
                setRecetaNueva(null)
              }}
            />

            {cliente && (
              <div className="mt-4 border-t border-slate-200 pt-4">
                <RecetaForm
                  clienteId={cliente.id}
                  recetaExistente={recetaExistente}
                  recetasDisponibles={recetas}
                  recetaNueva={recetaNueva}
                  onCambiar={setRecetaExistente}
                  onRecetaNueva={setRecetaNueva}
                />
              </div>
            )}
          </section>

          {/* Bloque 2: armazon y cristales */}
          <section className="tarjeta min-w-0 rounded-2xl p-4 sm:p-5">
            <h2 className="mb-4 flex items-center gap-3 text-base font-semibold text-slate-900">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700 ring-1 ring-brand-100">
                2
              </span>
              Armazón y cristales
            </h2>

            {cargandoCatalogo && <Cargando texto="Cargando inventario…" />}
            {errorCatalogo != null && <MensajeError error={errorCatalogo} onReintentar={cargarCatalogo} />}

            {!cargandoCatalogo && errorCatalogo == null && (
              <div className="grid gap-4">
                <div>
                  <div className="mb-2 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm font-semibold text-slate-800">
                      Armazones (stock y bajo pedido)
                    </p>
                    <label className="flex items-center gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={armazonPropio}
                        onChange={(evento) => setArmazonPropio(evento.target.checked)}
                      />
                      Armazón propio del cliente ($0)
                    </label>
                  </div>
                  {armazones.length === 0 ? (
                    <p className="text-sm text-slate-500">Sin armazones activos en inventario.</p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {armazones.map((producto) => (
                        <button
                          key={producto.id}
                          type="button"
                          disabled={armazonPropio}
                          onClick={() =>
                            producto.stockActual > 0
                              ? agregarProducto(producto, 'ARMAZON')
                              : agregarArmazonSinStock(producto)
                          }
                          className="group flex min-h-[72px] w-full min-w-0 flex-col items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-brand-400 hover:bg-brand-50/60 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white disabled:hover:shadow-none"
                        >
                          <span className="block w-full truncate text-sm font-semibold text-slate-800 transition-colors group-hover:text-brand-800">
                            {producto.descripcion}
                          </span>
                          <span className="flex w-full flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {formatoClp(producto.precioVentaClp)}
                            </span>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                producto.stockActual <= 0
                                  ? 'bg-slate-100 text-slate-600'
                                  : producto.stockBajo
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {producto.stockActual <= 0
                                ? 'Bajo pedido'
                                : producto.stockBajo
                                  ? `Stock bajo · ${producto.stockActual}`
                                  : `${producto.stockActual} disponibles`}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-800">
                    Cristales en stock
                  </p>
                  {cristales.length === 0 ? (
                    <p className="text-sm text-slate-500">Sin cristales en stock.</p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {cristales.map((producto) => (
                        <button
                          key={producto.id}
                          type="button"
                          disabled={producto.stockActual <= 0}
                          onClick={() => agregarProducto(producto, 'CRISTAL_STOCK')}
                          className="group flex min-h-[72px] w-full min-w-0 flex-col items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-brand-400 hover:bg-brand-50/60 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white disabled:hover:shadow-none"
                        >
                          <span className="block w-full truncate text-sm font-semibold text-slate-800 transition-colors group-hover:text-brand-800">
                            {producto.descripcion}
                          </span>
                          <span className="flex w-full flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {formatoClp(producto.precioVentaClp)}
                            </span>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                producto.stockActual <= 0
                                  ? 'bg-slate-100 text-slate-600'
                                  : producto.stockBajo
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {producto.stockActual <= 0
                                ? 'Sin stock'
                                : producto.stockBajo
                                  ? `Stock bajo · ${producto.stockActual}`
                                  : `${producto.stockActual} disponibles`}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="mb-3 text-sm font-semibold text-slate-800">
                    Armazón bajo pedido (sin stock)
                  </p>
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_auto]">
                    <input
                      className="campo"
                      aria-label="Descripción del armazón bajo pedido"
                      placeholder="Ej: Ray Ban RB2140 Wayfarer negro"
                      value={armazonPedido.descripcion}
                      onChange={(evento) =>
                        setArmazonPedido({ ...armazonPedido, descripcion: evento.target.value })
                      }
                    />
                    <input
                      className="campo"
                      type="number"
                      min={0}
                      aria-label="Precio de venta del armazón bajo pedido"
                      placeholder="Precio venta"
                      value={armazonPedido.precio || ''}
                      onChange={(evento) =>
                        setArmazonPedido({ ...armazonPedido, precio: Number(evento.target.value) })
                      }
                    />
                    <input
                      className="campo"
                      type="number"
                      min={0}
                      aria-label="Costo del armazón bajo pedido"
                      placeholder="Costo"
                      value={armazonPedido.costo || ''}
                      onChange={(evento) =>
                        setArmazonPedido({ ...armazonPedido, costo: Number(evento.target.value) })
                      }
                    />
                    <button
                      type="button"
                      className="boton-secundario"
                      disabled={armazonPropio}
                      onClick={agregarArmazonBajoPedido}
                    >
                      Agregar
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    Se vende sin descontar stock: el armazón se encarga al proveedor.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="mb-3 text-sm font-semibold text-slate-800">
                    Cristal bajo pedido a laboratorio
                  </p>
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_auto]">
                    <input
                      className="campo"
                      aria-label="Descripción del cristal para laboratorio"
                      placeholder="Ej: Multifocal antirreflejo + filtro azul"
                      value={cristalLaboratorio.descripcion}
                      onChange={(evento) =>
                        setCristalLaboratorio({ ...cristalLaboratorio, descripcion: evento.target.value })
                      }
                    />
                    <input
                      className="campo"
                      type="number"
                      min={0}
                      aria-label="Precio de venta del cristal para laboratorio"
                      placeholder="Precio venta"
                      value={cristalLaboratorio.precio || ''}
                      onChange={(evento) =>
                        setCristalLaboratorio({ ...cristalLaboratorio, precio: Number(evento.target.value) })
                      }
                    />
                    <input
                      className="campo"
                      type="number"
                      min={0}
                      aria-label="Costo del cristal de laboratorio"
                      placeholder="Costo lab."
                      value={cristalLaboratorio.costo || ''}
                      onChange={(evento) =>
                        setCristalLaboratorio({ ...cristalLaboratorio, costo: Number(evento.target.value) })
                      }
                    />
                    <button type="button" className="boton-secundario" onClick={agregarLaboratorio}>
                      Agregar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Detalle de items */}
          <section className="tarjeta min-w-0 rounded-2xl p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">Detalle del pedido</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                {lineas.length} {lineas.length === 1 ? 'ítem' : 'ítems'}
              </span>
            </div>
            {lineas.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
                <p className="text-sm font-semibold text-slate-700">Tu pedido está vacío</p>
                <p className="mt-1 text-sm text-slate-500">
                  Selecciona un armazón o cristal para comenzar.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Descripción</th>
                      <th className="text-center">Cant.</th>
                      <th className="text-right">Precio</th>
                      <th className="text-right">Subtotal</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((linea) => (
                      <tr key={linea.clave}>
                        <td className="text-xs font-semibold text-slate-500">{linea.tipo}</td>
                        <td>
                          {linea.descripcion}
                          {linea.bajoPedido && (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">
                              bajo pedido
                            </span>
                          )}
                        </td>
                        <td className="text-center">
                          <input
                            type="number"
                            min={1}
                            className="campo w-16 px-2 py-1 text-center"
                            value={linea.cantidad}
                            onChange={(evento) => cambiarCantidad(linea.clave, Number(evento.target.value))}
                          />
                        </td>
                        <td className="text-right">{formatoClp(linea.precioUnitarioClp)}</td>
                        <td className="text-right font-semibold">
                          {formatoClp(linea.precioUnitarioClp * linea.cantidad)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                            onClick={() => cambiarCantidad(linea.clave, 0)}
                          >
                            <IconoBasura className="h-3.5 w-3.5" />
                            Quitar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="etiqueta">Fecha prometida de entrega</label>
                <input
                  type="date"
                  className="campo"
                  min={hoyIso()}
                  value={fechaPrometida}
                  onChange={(evento) => setFechaPrometida(evento.target.value)}
                />
              </div>
              <div>
                <label className="etiqueta">Observaciones</label>
                <input
                  className="campo"
                  value={observaciones}
                  onChange={(evento) => setObservaciones(evento.target.value)}
                  placeholder="Ej: retira el viernes"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Bloque 3: resumen y abonos */}
        <aside className="grid min-w-0 content-start gap-4 lg:sticky lg:top-24 lg:self-start">
          <section className="tarjeta min-w-0 rounded-2xl p-4 sm:p-5">
            <h2 className="mb-4 flex items-center gap-3 text-base font-semibold text-slate-900">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700 ring-1 ring-brand-100">
                3
              </span>
              Resumen y abonos
            </h2>

            <dl className="grid gap-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal</dt>
                <dd className="font-semibold">{formatoClp(subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Descuento</dt>
                <dd className="flex items-center gap-1">
                  <span className="text-slate-400">$</span>
                  <input
                    type="number"
                    min={0}
                    max={subtotal}
                    className="campo w-28 px-2 py-1 text-right"
                    value={descuento}
                    onChange={(evento) =>
                      // Se acota al subtotal: un descuento mayor daria un total
                      // negativo y el backend lo rechazaria al confirmar.
                      setDescuento(
                        Math.min(Math.max(0, Number(evento.target.value) || 0), subtotal),
                      )
                    }
                  />
                </dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-base text-white">
                <dt className="font-semibold">Total</dt>
                <dd className="text-xl font-bold">{formatoClp(total)}</dd>
              </div>
              <div className="flex justify-between text-emerald-700">
                <dt>Abonado</dt>
                <dd className="font-semibold">{formatoClp(abonado)}</dd>
              </div>
              <div className="flex justify-between rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
                <dt className="font-semibold">Saldo pendiente</dt>
                <dd className="font-bold">{formatoClp(saldo)}</dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-slate-200 pt-3">
              <p className="mb-2 text-sm font-semibold text-slate-800">
                Registrar abono
              </p>
              <div className="grid gap-2">
                <select
                  className="campo"
                  aria-label="Medio de pago"
                  value={medioPago}
                  onChange={(evento) => setMedioPago(evento.target.value as MedioPago)}
                >
                  {MEDIOS.map((medio) => (
                    <option key={medio.valor} value={medio.valor}>
                      {medio.etiqueta}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={saldo}
                  className="campo"
                  aria-label="Monto del abono en pesos"
                  placeholder="Monto en pesos"
                  value={montoAbono || ''}
                  onChange={(evento) => {
                    setMontoAbono(Number(evento.target.value))
                    setErrorAbono(null)
                  }}
                />
                <input
                  className="campo"
                  aria-label="Referencia o voucher del pago"
                  placeholder="Referencia / voucher (opcional)"
                  value={referencia}
                  onChange={(evento) => setReferencia(evento.target.value)}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="boton-secundario flex-1"
                    onClick={agregarPago}
                    disabled={montoAbono <= 0 || saldo <= 0}
                    title={
                      saldo <= 0
                        ? 'No hay saldo pendiente que abonar'
                        : 'Agrega el abono a la lista'
                    }
                  >
                    Agregar abono
                  </button>
                  <button
                    type="button"
                    className="boton-secundario"
                    title="Abono inicial habitual: 50% del total"
                    onClick={() => {
                      setMontoAbono(Math.min(Math.round(total / 2), saldo))
                      setErrorAbono(null)
                    }}
                    disabled={saldo <= 0}
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    className="boton-secundario"
                    title="Cobrar todo el saldo pendiente"
                    onClick={() => {
                      setMontoAbono(saldo)
                      setErrorAbono(null)
                    }}
                    disabled={saldo <= 0}
                  >
                    Saldo
                  </button>
                </div>
                {errorAbono && (
                  <p className="text-xs font-medium text-rose-600">{errorAbono}</p>
                )}
              </div>

              {pagos.length > 0 && (
                <ul className="mt-3 grid gap-1 text-sm">
                  {pagos.map((pago, indice) => (
                    <li key={`${pago.medioPago}-${indice}`} className="flex justify-between">
                      <span className="text-slate-600">
                        {pago.medioPago} {pago.referencia ? `· ${pago.referencia}` : ''}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-semibold">{formatoClp(pago.montoClp)}</span>
                        <button
                          type="button"
                          className="text-xs text-rose-600 hover:underline"
                          onClick={() => {
                            setPagos((actuales) => actuales.filter((_, i) => i !== indice))
                            setErrorAbono(null)
                          }}
                        >
                          ✕
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 grid gap-2">
              <button
                type="button"
                className="boton-primario w-full py-3 text-base shadow-sm"
                disabled={enviando}
                onClick={() => void guardar('confirmar')}
              >
                {enviando ? 'Procesando…' : 'Confirmar venta y generar folio'}
              </button>
              <button
                type="button"
                className="boton-secundario w-full"
                disabled={enviando}
                onClick={() => void guardar('cotizacion')}
              >
                Guardar como cotización
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              La confirmación asigna el folio MINSAL, descuenta stock y registra el abono en una sola
              transacción.
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}

export default MesonPage
