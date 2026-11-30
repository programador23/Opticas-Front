import { useEffect, useMemo, useState } from 'react'
import BuscadorCliente from '../components/BuscadorCliente'
import type { ClienteSeleccionado } from '../components/BuscadorCliente'
import RecetaForm from '../components/RecetaForm'
import { Aviso, Cargando, MensajeError } from '../components/Comunes'
import { formatoClp, hoyIso } from '../lib/formato'
import { validarReceta } from '../lib/receta'
import type {
  ItemSolicitud,
  MedioPago,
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
  const [exito, setExito] = useState<string | null>(null)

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
      setError('El monto del abono debe ser mayor a cero')
      return
    }
    if (abonado + montoAbono > total) {
      setError('Los abonos no pueden superar el total de la orden')
      return
    }
    setError(null)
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

  const guardar = async (tipo: 'cotizacion' | 'confirmar') => {
    const solicitud = construirSolicitud()
    if (!solicitud) return

    setEnviando(true)
    setExito(null)
    try {
      const orden =
        tipo === 'cotizacion' ? await cotizarOrden(solicitud) : await confirmarOrden(solicitud)
      setExito(
        tipo === 'cotizacion'
          ? `Cotización N° ${orden.numeroOrden} guardada (sin descontar stock ni folio).`
          : `Venta confirmada: orden N° ${orden.numeroOrden} con folio MINSAL ${orden.folioLibro ?? '—'}. Saldo: ${formatoClp(orden.saldoClp)}`,
      )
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
    <div className="grid gap-5">
      <header>
        <h1 className="text-xl font-bold text-slate-900">Mesón</h1>
        <p className="text-sm text-slate-500">
          Cotizador, venta con receta y abonos en una sola vista.
        </p>
      </header>

      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      {error && <Aviso tipo="alerta">{error}</Aviso>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-5">
          {/* Bloque 1: cliente y receta */}
          <section className="tarjeta p-4">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
              1 · Cliente y receta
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
          <section className="tarjeta p-4">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
              2 · Armazón y cristales
            </h2>

            {cargandoCatalogo && <Cargando texto="Cargando inventario…" />}
            {errorCatalogo != null && <MensajeError error={errorCatalogo} onReintentar={cargarCatalogo} />}

            {!cargandoCatalogo && errorCatalogo == null && (
              <div className="grid gap-4">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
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
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm transition hover:border-marca-400 hover:bg-marca-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="block font-semibold text-slate-800">{producto.descripcion}</span>
                          <span className="text-xs text-slate-500">
                            {formatoClp(producto.precioVentaClp)} ·{' '}
                            {producto.stockActual > 0
                              ? `stock ${producto.stockActual}${producto.stockBajo ? ' ⚠️' : ''}`
                              : 'sin stock · bajo pedido'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm transition hover:border-marca-400 hover:bg-marca-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="block font-semibold text-slate-800">{producto.descripcion}</span>
                          <span className="text-xs text-slate-500">
                            {formatoClp(producto.precioVentaClp)} · stock {producto.stockActual}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-dashed border-slate-300 p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Armazón bajo pedido (sin stock)
                  </p>
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_auto]">
                    <input
                      className="campo"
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

                <div className="rounded-lg border border-dashed border-slate-300 p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Cristal bajo pedido a laboratorio
                  </p>
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_auto]">
                    <input
                      className="campo"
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
          <section className="tarjeta p-4">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
              Detalle del pedido
            </h2>
            {lineas.length === 0 ? (
              <p className="text-sm text-slate-500">Aún no hay ítems en el pedido.</p>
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
                            className="text-xs font-semibold text-rose-600 hover:underline"
                            onClick={() => cambiarCantidad(linea.clave, 0)}
                          >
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
        <aside className="grid content-start gap-4">
          <section className="tarjeta p-4">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
              3 · Resumen y abonos
            </h2>

            <dl className="grid gap-2 text-sm">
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
                    onChange={(evento) => setDescuento(Math.max(0, Number(evento.target.value)))}
                  />
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
                <dt className="font-semibold">Total</dt>
                <dd className="font-bold text-slate-900">{formatoClp(total)}</dd>
              </div>
              <div className="flex justify-between text-emerald-700">
                <dt>Abonado</dt>
                <dd className="font-semibold">{formatoClp(abonado)}</dd>
              </div>
              <div className="flex justify-between rounded-lg bg-amber-50 px-2 py-1 text-amber-900">
                <dt className="font-semibold">Saldo pendiente</dt>
                <dd className="font-bold">{formatoClp(saldo)}</dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-slate-200 pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Registrar abono
              </p>
              <div className="grid gap-2">
                <select
                  className="campo"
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
                  className="campo"
                  placeholder="Monto en pesos"
                  value={montoAbono || ''}
                  onChange={(evento) => setMontoAbono(Number(evento.target.value))}
                />
                <input
                  className="campo"
                  placeholder="Referencia / voucher (opcional)"
                  value={referencia}
                  onChange={(evento) => setReferencia(evento.target.value)}
                />
                <div className="flex gap-2">
                  <button type="button" className="boton-secundario flex-1" onClick={agregarPago}>
                    Agregar abono
                  </button>
                  <button
                    type="button"
                    className="boton-secundario"
                    title="Abono inicial habitual: 50% del total"
                    onClick={() => setMontoAbono(Math.min(Math.round(total / 2), saldo))}
                    disabled={saldo <= 0}
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    className="boton-secundario"
                    title="Cobrar todo el saldo pendiente"
                    onClick={() => setMontoAbono(saldo)}
                    disabled={saldo <= 0}
                  >
                    Saldo
                  </button>
                </div>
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
                          onClick={() => setPagos((actuales) => actuales.filter((_, i) => i !== indice))}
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
                className="boton-primario"
                disabled={enviando}
                onClick={() => void guardar('confirmar')}
              >
                {enviando ? 'Procesando…' : 'Confirmar venta y generar folio'}
              </button>
              <button
                type="button"
                className="boton-secundario"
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
