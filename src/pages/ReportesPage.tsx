import { useCallback, useEffect, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio } from '../components/Comunes'
import { ETIQUETAS_ESTADO, formatoClp, formatoFecha, hoyIso } from '../lib/formato'
import type { ReporteMargenes } from '../lib/tipos'
import { exportarReporteMargenes, reporteMargenes } from '../services/apiOptica'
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

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    reporteMargenes(desde, hasta)
      .then(setReporte)
      .catch(setError)
      .finally(() => setCargando(false))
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
      {error != null && <MensajeError error={error} onReintentar={cargar} />}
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
                      <td className="text-right text-slate-500">{formatoClp(linea.costoClp)}</td>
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
        </>
      )}
    </div>
  )
}

export default ReportesPage
