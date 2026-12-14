import { useCallback, useEffect, useMemo, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import {
  ETIQUETAS_ESTADO,
  ETIQUETAS_MEDIO_PAGO,
  formatoClp,
  formatoFecha,
  formatoFechaHora,
  hoyIso,
} from '../lib/formato'
import type { MedioPago, Producto, ResumenCaja, TipoProducto } from '../lib/tipos'
import {
  buscarProductos,
  guardarProducto,
  productosStockBajo,
  resumenCaja,
} from '../services/apiOptica'
import { ErrorApi } from '../services/clienteHttp'
import { useSesion } from '../lib/SesionContexto'

const ultimoDiaDelMes = (mes: string): string => {
  const [anio, numeroMes] = mes.split('-').map(Number)
  const ultimo = new Date(anio, numeroMes, 0).getDate()
  return `${mes}-${String(ultimo).padStart(2, '0')}`
}

const formatearProducto = (producto: Producto | null) => ({
  sku: producto?.sku ?? '',
  tipo: producto?.tipo ?? ('ARMAZON' as TipoProducto),
  marca: producto?.marca ?? '',
  modelo: producto?.modelo ?? '',
  color: producto?.color ?? '',
  material: producto?.material ?? '',
  tipoCristal: producto?.tipoCristal ?? '',
  tratamientos: producto?.tratamientos ?? '',
  precioVentaClp: producto?.precioVentaClp ?? 0,
  costoClp: producto?.costoClp ?? 0,
  stockActual: producto?.stockActual ?? 0,
  stockMinimo: producto?.stockMinimo ?? 0,
  activo: producto?.activo ?? true,
})

const InventarioCajaPage = () => {
  const { sesion } = useSesion()
  const esAdmin = sesion?.rol === 'ADMIN_OPTICA' || sesion?.rol === 'MASTER'
  // El vendedor rinde su turno: ve la caja del dia en curso, sin historial ni
  // mes completo.
  const esVendedor = sesion?.rol === 'VENDEDOR'

  const [modoCaja, setModoCaja] = useState<'dia' | 'mes'>('dia')
  const [fecha, setFecha] = useState(hoyIso())
  const [mes, setMes] = useState(hoyIso().slice(0, 7))
  const [caja, setCaja] = useState<ResumenCaja | null>(null)
  const [cargandoCaja, setCargandoCaja] = useState(true)
  const [errorCaja, setErrorCaja] = useState<unknown>(null)
  const [filtroMovimiento, setFiltroMovimiento] = useState('')
  const [filtroMedio, setFiltroMedio] = useState<'' | MedioPago>('')

  const [productos, setProductos] = useState<Producto[]>([])
  const [stockBajo, setStockBajo] = useState<Producto[]>([])
  const [filtroTipo, setFiltroTipo] = useState<'' | TipoProducto>('')
  const [texto, setTexto] = useState('')
  const [cargandoProductos, setCargandoProductos] = useState(true)
  const [errorProductos, setErrorProductos] = useState<unknown>(null)

  const [editando, setEditando] = useState<Producto | null>(null)
  const [formularioAbierto, setFormularioAbierto] = useState(false)
  const [formulario, setFormulario] = useState(formatearProducto(null))
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const cargarCaja = useCallback(() => {
    setCargandoCaja(true)
    setErrorCaja(null)
    const filtros =
      modoCaja === 'mes'
        ? { desde: `${mes}-01`, hasta: ultimoDiaDelMes(mes) }
        : { fecha }
    resumenCaja(filtros)
      .then(setCaja)
      .catch(setErrorCaja)
      .finally(() => setCargandoCaja(false))
  }, [fecha, mes, modoCaja])

  const cargarProductos = useCallback(() => {
    setCargandoProductos(true)
    setErrorProductos(null)
    Promise.all([
      buscarProductos(filtroTipo || undefined, texto || undefined, 0, 100),
      productosStockBajo(),
    ])
      .then(([pagina, bajos]) => {
        setProductos(pagina.contenido)
        setStockBajo(bajos)
      })
      .catch(setErrorProductos)
      .finally(() => setCargandoProductos(false))
  }, [filtroTipo, texto])

  useEffect(cargarCaja, [cargarCaja])
  useEffect(cargarProductos, [cargarProductos])

  const abrirFormulario = (producto: Producto | null) => {
    setEditando(producto)
    setFormulario(formatearProducto(producto))
    setErrorFormulario(null)
    setFormularioAbierto(true)
  }

  const totalProductos = useMemo(() => productos.length, [productos])

  /**
   * Los movimientos ya vienen completos en el resumen de caja, asi que el
   * filtro se resuelve en memoria: no hace falta otra llamada al backend.
   */
  const movimientosFiltrados = useMemo(() => {
    if (!caja) return []
    const texto = filtroMovimiento.trim().toLowerCase()
    return caja.movimientos.filter((movimiento) => {
      if (filtroMedio && movimiento.medioPago !== filtroMedio) return false
      if (!texto) return true
      return (
        (movimiento.clienteNombre ?? '').toLowerCase().includes(texto) ||
        String(movimiento.numeroOrden ?? '').includes(texto)
      )
    })
  }, [caja, filtroMovimiento, filtroMedio])

  const totalFiltrado = useMemo(
    () => movimientosFiltrados.reduce((suma, movimiento) => suma + movimiento.montoClp, 0),
    [movimientosFiltrados],
  )

  const guardar = async () => {
    setGuardando(true)
    setErrorFormulario(null)
    try {
      await guardarProducto(editando?.id ?? null, {
        sku: formulario.sku || undefined,
        tipo: formulario.tipo,
        marca: formulario.marca || undefined,
        modelo: formulario.modelo || undefined,
        color: formulario.color || undefined,
        material: formulario.material || undefined,
        tipoCristal: formulario.tipoCristal || undefined,
        tratamientos: formulario.tratamientos || undefined,
        precioVentaClp: formulario.precioVentaClp,
        costoClp: formulario.costoClp,
        stockActual: formulario.stockActual,
        stockMinimo: formulario.stockMinimo,
        activo: formulario.activo,
      })
      setAviso(editando ? 'Producto actualizado.' : 'Producto creado.')
      setFormularioAbierto(false)
      cargarProductos()
    } catch (ex) {
      setErrorFormulario(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible guardar el producto')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="grid gap-6">
      <header className="border-b border-slate-200 pb-5">
        <h1 className="titulo-pagina">Inventario y Caja</h1>
        <p className="descripcion-pagina">
          {esVendedor
            ? 'Cuadratura del día por medio de pago e inventario de armazones y cristales.'
            : 'Cuadratura por medio de pago (día o mes completo) e inventario de armazones y cristales.'}
        </p>
      </header>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}

      {/* Caja */}
      <section className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            {modoCaja === 'mes' ? 'Caja del mes' : 'Caja diaria'}
          </h2>
          <div className="flex flex-wrap items-end gap-2">
            {!esVendedor && (
              <div className="flex overflow-hidden rounded-lg border border-slate-300">
                {(['dia', 'mes'] as const).map((modo) => (
                  <button
                    key={modo}
                    type="button"
                    className={`px-3 py-2 text-xs font-semibold ${
                      modoCaja === modo
                        ? 'bg-brand-600 text-white'
                        : 'bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                    onClick={() => setModoCaja(modo)}
                  >
                    {modo === 'dia' ? 'Día' : 'Mes'}
                  </button>
                ))}
              </div>
            )}
            {esVendedor ? (
              <p className="text-xs text-slate-500">Caja del día en curso.</p>
            ) : modoCaja === 'dia' ? (
              <div>
                <label className="etiqueta" htmlFor="fecha-caja">
                  Fecha
                </label>
                <input
                  id="fecha-caja"
                  type="date"
                  className="campo"
                  value={fecha}
                  onChange={(evento) => setFecha(evento.target.value)}
                />
              </div>
            ) : (
              <div>
                <label className="etiqueta" htmlFor="mes-caja">
                  Mes
                </label>
                <input
                  id="mes-caja"
                  type="month"
                  className="campo"
                  value={mes}
                  onChange={(evento) => setMes(evento.target.value)}
                />
              </div>
            )}
            <button type="button" className="boton-secundario" onClick={cargarCaja}>
              Actualizar
            </button>
          </div>
        </div>

        {errorCaja != null && <MensajeError error={errorCaja} onReintentar={cargarCaja} />}
        {cargandoCaja && <Cargando texto="Calculando cuadratura…" />}

        {caja && !cargandoCaja && (
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { etiqueta: 'Efectivo', valor: caja.totalEfectivoClp, clase: 'text-emerald-700' },
                { etiqueta: 'Tarjeta', valor: caja.totalTarjetaClp, clase: 'text-sky-700' },
                { etiqueta: 'Transferencia', valor: caja.totalTransferenciaClp, clase: 'text-indigo-700' },
                {
                  etiqueta: esVendedor ? 'Total del día' : 'Total del período',
                  valor: caja.totalDiaClp,
                  clase: 'text-slate-900',
                },
              ].map((tarjeta) => (
                <div key={tarjeta.etiqueta} className="tarjeta p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {tarjeta.etiqueta}
                  </p>
                  <p className={`mt-1 text-xl font-bold ${tarjeta.clase}`}>{formatoClp(tarjeta.valor)}</p>
                </div>
              ))}
            </div>

            {modoCaja === 'mes' && (
              <div className="tarjeta overflow-hidden">
                <h3 className="border-b border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">
                  Desglose diario ({caja.dias.length} día(s) con movimientos)
                </h3>
                {caja.dias.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-slate-500">Sin movimientos en el mes.</p>
                ) : (
                  <div className="max-h-80 overflow-auto">
                    <table className="tabla">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th className="text-right">Efectivo</th>
                          <th className="text-right">Tarjeta</th>
                          <th className="text-right">Transferencia</th>
                          <th className="text-right">Pagos</th>
                          <th className="text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {caja.dias.map((dia) => (
                          <tr key={dia.fecha}>
                            <td className="font-semibold">{formatoFecha(dia.fecha)}</td>
                            <td className="text-right">{formatoClp(dia.efectivoClp)}</td>
                            <td className="text-right">{formatoClp(dia.tarjetaClp)}</td>
                            <td className="text-right">{formatoClp(dia.transferenciaClp)}</td>
                            <td className="text-right text-slate-500">{dia.cantidadPagos}</td>
                            <td className="text-right font-bold">{formatoClp(dia.totalClp)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-50 font-bold">
                          <td>Total mes</td>
                          <td className="text-right">{formatoClp(caja.totalEfectivoClp)}</td>
                          <td className="text-right">{formatoClp(caja.totalTarjetaClp)}</td>
                          <td className="text-right">{formatoClp(caja.totalTransferenciaClp)}</td>
                          <td className="text-right">{caja.cantidadPagos}</td>
                          <td className="text-right">{formatoClp(caja.totalDiaClp)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            )}

            <div className="tarjeta overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2">
                <h3 className="text-sm font-semibold text-slate-700">
                  Movimientos ({movimientosFiltrados.length}
                  {movimientosFiltrados.length !== caja.movimientos.length &&
                    ` de ${caja.movimientos.length}`}
                  )
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className="campo w-52"
                    placeholder="Cliente o N° de orden"
                    value={filtroMovimiento}
                    onChange={(evento) => setFiltroMovimiento(evento.target.value)}
                  />
                  <select
                    className="campo w-auto"
                    value={filtroMedio}
                    onChange={(evento) => setFiltroMedio(evento.target.value as '' | MedioPago)}
                  >
                    <option value="">Todos los medios</option>
                    {Object.entries(ETIQUETAS_MEDIO_PAGO).map(([valor, etiqueta]) => (
                      <option key={valor} value={valor}>
                        {etiqueta}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {caja.movimientos.length === 0 ? (
                <p className="px-4 py-6 text-sm text-slate-500">
                  Sin movimientos en {modoCaja === 'mes' ? 'el mes' : 'la fecha'}.
                </p>
              ) : movimientosFiltrados.length === 0 ? (
                <p className="px-4 py-6 text-sm text-slate-500">
                  Ningún movimiento coincide con el filtro.
                </p>
              ) : (
                <div className="max-h-96 overflow-auto">
                  <table className="tabla">
                    <thead>
                      <tr>
                        <th>Hora</th>
                        <th>Orden</th>
                        <th>Cliente</th>
                        <th>Medio</th>
                        <th className="text-right">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimientosFiltrados.map((movimiento) => (
                        <tr key={movimiento.pagoId}>
                          <td className="text-xs text-slate-500">
                            {formatoFechaHora(movimiento.registradoEn)}
                          </td>
                          <td className="font-semibold">N° {movimiento.numeroOrden}</td>
                          <td className="text-xs">{movimiento.clienteNombre}</td>
                          <td className="text-xs">{ETIQUETAS_MEDIO_PAGO[movimiento.medioPago]}</td>
                          <td className="text-right font-semibold">{formatoClp(movimiento.montoClp)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-50 font-bold">
                        <td colSpan={4}>Total filtrado</td>
                        <td className="text-right">{formatoClp(totalFiltrado)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            <div className="tarjeta overflow-hidden">
              <h3 className="border-b border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">
                Órdenes con saldo pendiente ({caja.saldosPendientes.length})
              </h3>
              {caja.saldosPendientes.length === 0 ? (
                <p className="px-4 py-6 text-sm text-slate-500">Todas las órdenes están pagadas.</p>
              ) : (
                <div className="max-h-72 overflow-auto">
                  <table className="tabla">
                    <thead>
                      <tr>
                        <th>Orden</th>
                        <th>Cliente</th>
                        <th>Estado</th>
                        <th>Prometida</th>
                        <th className="text-right">Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {caja.saldosPendientes.map((saldo) => (
                        <tr key={saldo.ordenId}>
                          <td className="font-semibold">N° {saldo.numeroOrden}</td>
                          <td className="text-xs">{saldo.clienteNombre}</td>
                          <td className="text-xs">{ETIQUETAS_ESTADO[saldo.estado] ?? saldo.estado}</td>
                          <td className="text-xs">{formatoFecha(saldo.fechaPrometida)}</td>
                          <td className="text-right font-bold text-amber-800">
                            {formatoClp(saldo.saldoClp)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Inventario */}
      <section className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            Inventario ({totalProductos})
          </h2>
          <div className="flex flex-wrap items-end gap-2">
            <select
              className="campo w-auto"
              value={filtroTipo}
              onChange={(evento) => setFiltroTipo(evento.target.value as '' | TipoProducto)}
            >
              <option value="">Todos los tipos</option>
              <option value="ARMAZON">Armazones</option>
              <option value="CRISTAL_STOCK">Cristales en stock</option>
              <option value="ACCESORIO">Accesorios</option>
              <option value="LENTE_SOL">Lentes de sol</option>
            </select>
            <input
              className="campo w-48"
              placeholder="Buscar marca, modelo o SKU"
              value={texto}
              onChange={(evento) => setTexto(evento.target.value)}
            />
            {esAdmin && (
              <button type="button" className="boton-primario" onClick={() => abrirFormulario(null)}>
                + Nuevo producto
              </button>
            )}
          </div>
        </div>

        {stockBajo.length > 0 && (
          <Aviso tipo="alerta">
            <strong>Alerta de stock:</strong> {stockBajo.length} producto(s) con stock igual o bajo el
            mínimo: {stockBajo.map((producto) => producto.descripcion).join(', ')}
          </Aviso>
        )}

        {errorProductos != null && <MensajeError error={errorProductos} onReintentar={cargarProductos} />}
        {cargandoProductos && <Cargando texto="Cargando inventario…" />}
        {!cargandoProductos && productos.length === 0 && (
          <MensajeVacio>No hay productos que coincidan con el filtro.</MensajeVacio>
        )}

        {!cargandoProductos && productos.length > 0 && (
          <div className="tarjeta overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th className="hidden xl:table-cell">SKU</th>
                  <th className="hidden xl:table-cell">Tipo</th>
                  <th>Descripción</th>
                  <th className="text-right">Precio</th>
                  <th className="hidden text-right 2xl:table-cell">Costo</th>
                  <th className="text-center">Stock</th>
                  <th className="hidden text-center 2xl:table-cell">Mínimo</th>
                  <th className="hidden xl:table-cell">Estado</th>
                  {esAdmin && <th className="text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {productos.map((producto) => (
                  <tr key={producto.id}>
                    <td className="hidden text-xs text-slate-500 xl:table-cell">
                      {producto.sku ?? '—'}
                    </td>
                    <td className="hidden text-xs xl:table-cell">{producto.tipo}</td>
                    <td className="max-w-[16rem]">
                      <p className="truncate font-medium text-slate-900">{producto.descripcion}</p>
                      <p className="text-xs text-slate-500 xl:hidden">
                        {producto.sku ?? '—'} · mínimo {producto.stockMinimo}
                      </p>
                    </td>
                    <td className="whitespace-nowrap text-right">
                      {formatoClp(producto.precioVentaClp)}
                    </td>
                    <td className="hidden whitespace-nowrap text-right text-slate-500 2xl:table-cell">
                      {formatoClp(producto.costoClp)}
                    </td>
                    <td
                      className={`text-center font-bold ${
                        producto.stockBajo ? 'text-rose-700' : 'text-slate-800'
                      }`}
                    >
                      {producto.stockActual}
                    </td>
                    <td className="hidden text-center text-slate-500 2xl:table-cell">
                      {producto.stockMinimo}
                    </td>
                    <td className="hidden xl:table-cell">
                      <span
                        className={`chip ${
                          producto.activo
                            ? 'bg-emerald-100 text-emerald-800 ring-emerald-200'
                            : 'bg-slate-100 text-slate-500 ring-slate-200'
                        }`}
                      >
                        {producto.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    {esAdmin && (
                      <td className="text-right">
                        <button
                          type="button"
                          className="text-xs font-semibold text-brand-700 hover:underline"
                          onClick={() => abrirFormulario(producto)}
                        >
                          Editar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        abierto={formularioAbierto}
        titulo={editando ? 'Editar producto' : 'Nuevo producto'}
        onCerrar={() => setFormularioAbierto(false)}
      >
        <div className="grid gap-3">
          {errorFormulario && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorFormulario}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="etiqueta">Tipo</label>
              <select
                className="campo"
                value={formulario.tipo}
                onChange={(evento) =>
                  setFormulario({ ...formulario, tipo: evento.target.value as TipoProducto })
                }
              >
                <option value="ARMAZON">Armazón</option>
                <option value="CRISTAL_STOCK">Cristal en stock</option>
                <option value="ACCESORIO">Accesorio</option>
                <option value="LENTE_SOL">Lente de sol</option>
              </select>
            </div>
            <div>
              <label className="etiqueta">SKU</label>
              <input
                className="campo"
                value={formulario.sku}
                onChange={(evento) => setFormulario({ ...formulario, sku: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta">Marca</label>
              <input
                className="campo"
                value={formulario.marca}
                onChange={(evento) => setFormulario({ ...formulario, marca: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta">Modelo</label>
              <input
                className="campo"
                value={formulario.modelo}
                onChange={(evento) => setFormulario({ ...formulario, modelo: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta">Color</label>
              <input
                className="campo"
                value={formulario.color}
                onChange={(evento) => setFormulario({ ...formulario, color: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta">Material</label>
              <input
                className="campo"
                value={formulario.material}
                onChange={(evento) => setFormulario({ ...formulario, material: evento.target.value })}
              />
            </div>
            {formulario.tipo === 'CRISTAL_STOCK' && (
              <>
                <div>
                  <label className="etiqueta">Tipo de cristal</label>
                  <select
                    className="campo"
                    value={formulario.tipoCristal}
                    onChange={(evento) =>
                      setFormulario({ ...formulario, tipoCristal: evento.target.value })
                    }
                  >
                    <option value="">—</option>
                    <option value="MONOFOCAL">Monofocal</option>
                    <option value="BIFOCAL">Bifocal</option>
                    <option value="MULTIFOCAL">Multifocal</option>
                    <option value="CONTACTO">Contacto</option>
                  </select>
                </div>
                <div>
                  <label className="etiqueta">Tratamientos</label>
                  <input
                    className="campo"
                    value={formulario.tratamientos}
                    onChange={(evento) =>
                      setFormulario({ ...formulario, tratamientos: evento.target.value })
                    }
                  />
                </div>
              </>
            )}
            <div>
              <label className="etiqueta">Precio venta</label>
              <input
                type="number"
                className="campo"
                value={formulario.precioVentaClp}
                onChange={(evento) =>
                  setFormulario({ ...formulario, precioVentaClp: Number(evento.target.value) })
                }
              />
            </div>
            <div>
              <label className="etiqueta">Costo</label>
              <input
                type="number"
                className="campo"
                value={formulario.costoClp}
                onChange={(evento) => setFormulario({ ...formulario, costoClp: Number(evento.target.value) })}
              />
            </div>
            <div>
              <label className="etiqueta">Stock actual</label>
              <input
                type="number"
                className="campo"
                value={formulario.stockActual}
                onChange={(evento) =>
                  setFormulario({ ...formulario, stockActual: Number(evento.target.value) })
                }
              />
            </div>
            <div>
              <label className="etiqueta">Stock mínimo</label>
              <input
                type="number"
                className="campo"
                value={formulario.stockMinimo}
                onChange={(evento) =>
                  setFormulario({ ...formulario, stockMinimo: Number(evento.target.value) })
                }
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={formulario.activo}
              onChange={(evento) => setFormulario({ ...formulario, activo: evento.target.checked })}
            />
            Producto activo
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="boton-secundario" onClick={() => setFormularioAbierto(false)}>
              Cancelar
            </button>
            <button type="button" className="boton-primario" disabled={guardando} onClick={guardar}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default InventarioCajaPage
