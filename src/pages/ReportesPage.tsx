import { useCallback, useEffect, useRef, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import ReporteMensual from '../components/ReporteMensual'
import { ETIQUETAS_ESTADO, formatoClp, formatoFecha, hoyIso } from '../lib/formato'
import type { CostosOrden, ReporteMargenes } from '../lib/tipos'
import { actualizarCostosOrden, exportarReporteMargenes, obtenerCostosOrden, reporteMargenes } from '../services/apiOptica'
import { guardarArchivo } from '../services/clienteHttp'

const primerDiaMes = () => {
  const hoy = new Date()
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`
}

const ReportesPage = () => {
  const [desde, setDesde] = useState(primerDiaMes())
  const [hasta, setHasta] = useState(hoyIso())
  const [reporte, setReporte] = useState<ReporteMargenes | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [exportando, setExportando] = useState(false)
  const [costos, setCostos] = useState<CostosOrden | null>(null)
  const [valores, setValores] = useState<Record<number, string>>({})
  const [cargandoOrden, setCargandoOrden] = useState<number | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [errorCostos, setErrorCostos] = useState<unknown>(null)
  const [revisionMensual, setRevisionMensual] = useState(0)
  const solicitudReporte = useRef(0)

  const cargar = useCallback(() => {
    const solicitud = ++solicitudReporte.current
    setCargando(true)
    setError(null)
    reporteMargenes(desde, hasta)
      .then((resultado) => { if (solicitud === solicitudReporte.current) setReporte(resultado) })
      .catch((ex) => { if (solicitud === solicitudReporte.current) setError(ex) })
      .finally(() => { if (solicitud === solicitudReporte.current) setCargando(false) })
  }, [desde, hasta])

  useEffect(cargar, [cargar])

  const exportar = async () => {
    setError(null)
    setAviso(null)
    setExportando(true)
    try {
      const { blob, nombre } = await exportarReporteMargenes(desde, hasta)
      guardarArchivo(blob, nombre)
      setAviso('Reporte exportado en Excel.')
    } catch (ex) {
      setError(ex)
    } finally {
      setExportando(false)
    }
  }

  const editarCostos = async (id: number) => {
    setErrorCostos(null)
    setAviso(null)
    setCargandoOrden(id)
    try {
      const detalle = await obtenerCostosOrden(id)
      setValores(Object.fromEntries(detalle.items.map((item) => [item.id, String(item.costoUnitarioClp)])))
      setCostos(detalle)
    } catch (ex) {
      setErrorCostos(ex)
    } finally {
      setCargandoOrden(null)
    }
  }

  const guardarCostos = async () => {
    if (!costos || costos.items.length === 0) return
    const items = costos.items.map((item) => ({
      id: item.id,
      costoAnteriorClp: item.costoUnitarioClp,
      texto: valores[item.id] ?? '',
      cantidad: item.cantidad,
    }))
    let total = 0
    for (const item of items) {
      const valor = Number(item.texto)
      if (!/^\d+$/.test(item.texto) || !Number.isSafeInteger(valor) ||
          !Number.isSafeInteger(valor * item.cantidad) || !Number.isSafeInteger(total + valor * item.cantidad)) {
        setErrorCostos(new Error('Ingrese costos enteros no negativos y un total válido.'))
        return
      }
      total += valor * item.cantidad
    }
    setErrorCostos(null)
    setGuardando(true)
    try {
      await actualizarCostosOrden(costos.ordenId, items.map((item) => ({
        id: item.id,
        costoAnteriorClp: item.costoAnteriorClp,
        costoUnitarioClp: Number(item.texto),
      })))
      setCostos(null)
      setAviso('Costos actualizados. El reporte y la exportación reflejan los nuevos valores.')
      cargar()
      setRevisionMensual((actual) => actual + 1)
    } catch (ex) {
      setErrorCostos(ex)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="grid gap-5">
      <header className="encabezado-pagina">
        <div className="min-w-0">
          <h1 className="titulo-pagina">Márgenes y costos reales</h1>
          <p className="descripcion-pagina">
            Utilidad neta por orden comparando precio de venta contra costo de armazón y laboratorio.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto">
          <div className="min-w-0 sm:min-w-[150px]">
            <label className="etiqueta" htmlFor="desde">
              Desde
            </label>
            <input
              id="desde"
              type="date"
              className="campo"
              value={desde}
              onChange={(evento) => setDesde(evento.target.value)}
            />
          </div>
          <div className="min-w-0 sm:min-w-[150px]">
            <label className="etiqueta" htmlFor="hasta">
              Hasta
            </label>
            <input
              id="hasta"
              type="date"
              className="campo"
              value={hasta}
              onChange={(evento) => setHasta(evento.target.value)}
            />
          </div>
          <button
            type="button"
            className="boton-secundario col-span-2 w-full sm:w-auto"
            disabled={exportando}
            onClick={() => void exportar()}
          >
            {exportando ? 'Exportando…' : 'Exportar Excel'}
          </button>
        </div>
      </header>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      <h2 className="text-base font-semibold text-slate-900">
        Detalle por orden · {formatoFecha(desde)} al {formatoFecha(hasta)}
      </h2>
      {error != null && <MensajeError error={error} onReintentar={cargar} />}
      {errorCostos != null && !costos && <MensajeError error={errorCostos} />}
      {cargando && <Cargando texto="Calculando márgenes…" />}

      {reporte && !cargando && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { etiqueta: 'Ventas', valor: formatoClp(reporte.totalVentasClp), clase: 'text-slate-900' },
              { etiqueta: 'Costos', valor: formatoClp(reporte.totalCostosClp), clase: 'text-slate-600' },
              { etiqueta: 'Utilidad', valor: formatoClp(reporte.utilidadClp), clase: 'text-emerald-700' },
              {
                etiqueta: 'Margen',
                valor: `${reporte.margenPorcentaje.toFixed(1)}%`,
                clase: 'text-marca-700',
              },
            ].map((tarjeta) => (
              <div key={tarjeta.etiqueta} className="tarjeta p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {tarjeta.etiqueta}
                </p>
                <p className={`mt-1 text-xl font-bold ${tarjeta.clase}`}>{tarjeta.valor}</p>
              </div>
            ))}
          </div>

          {reporte.ordenes.length === 0 ? (
            <MensajeVacio>No hay órdenes facturadas en el rango seleccionado.</MensajeVacio>
          ) : (
            <div className="tarjeta overflow-x-auto">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Orden</th>
                    <th>Cliente</th>
                    <th>Fecha</th>
                    <th>Estado</th>
                    <th className="text-right">Venta</th>
                    <th className="text-right">Costo</th>
                    <th className="text-right">Utilidad</th>
                    <th className="text-right">Margen</th>
                  </tr>
                </thead>
                <tbody>
                  {reporte.ordenes.map((linea) => (
                    <tr key={linea.ordenId}>
                      <td className="font-semibold">N° {linea.numeroOrden}</td>
                      <td>{linea.clienteNombre}</td>
                      <td>{formatoFecha(linea.fecha)}</td>
                      <td className="text-xs">{ETIQUETAS_ESTADO[linea.estado] ?? linea.estado}</td>
                      <td className="text-right">{formatoClp(linea.ventaClp)}</td>
                      <td className="text-right text-slate-500">
                        <div>{formatoClp(linea.costoClp)}</div>
                        <button
                          type="button"
                          className="text-xs font-semibold text-marca-700 underline disabled:opacity-50"
                          aria-label={`Editar costos de la orden ${linea.numeroOrden}`}
                          disabled={cargandoOrden !== null}
                          onClick={() => void editarCostos(linea.ordenId)}
                        >
                          {cargandoOrden === linea.ordenId ? 'Cargando…' : 'Editar costos'}
                        </button>
                      </td>
                      <td
                        className={`text-right font-semibold ${
                          linea.utilidadClp >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatoClp(linea.utilidadClp)}
                      </td>
                      <td className="text-right">{linea.margenPorcentaje.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Modal
            abierto={costos !== null}
            titulo={`Editar costos de orden N° ${costos?.numeroOrden ?? ''}`}
            onCerrar={() => { if (!guardando) { setCostos(null); setErrorCostos(null) } }}
          >
            {costos && (
              <div className="grid gap-4">
                <p className="text-sm text-slate-600">
                  Ingresa el costo unitario de cada producto o servicio. No se modificarán los costos del catálogo.
                </p>
                {errorCostos != null && <MensajeError error={errorCostos} />}
                {costos.items.length === 0 && <MensajeVacio>Esta orden no tiene ítems para editar.</MensajeVacio>}
                {costos.items.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                    <p className="font-semibold text-slate-800">{item.descripcion}</p>
                    <p className="text-sm text-slate-500">Cantidad: {item.cantidad}</p>
                    <label className="etiqueta mt-2" htmlFor={`costo-${item.id}`}>Costo unitario (CLP)</label>
                    <input
                      id={`costo-${item.id}`}
                      type="number"
                      min="0"
                      step="1"
                      className="campo"
                      value={valores[item.id] ?? ''}
                      disabled={guardando}
                      onChange={(evento) => setValores({ ...valores, [item.id]: evento.target.value })}
                    />
                  </div>
                ))}
                <div className="flex justify-end gap-2">
                  <button type="button" className="boton-secundario" disabled={guardando}
                    onClick={() => { setCostos(null); setErrorCostos(null) }}>
                    Cancelar
                  </button>
                  <button type="button" className="boton-primario" disabled={guardando || costos.items.length === 0}
                    onClick={() => void guardarCostos()}>
                    {guardando ? 'Guardando…' : 'Guardar costos'}
                  </button>
                </div>
              </div>
            )}
          </Modal>
        </>
      )}
      <ReporteMensual revision={revisionMensual} />
    </div>
  )
}

export default ReportesPage
