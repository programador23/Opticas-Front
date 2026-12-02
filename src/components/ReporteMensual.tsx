import { useEffect, useState } from 'react'
import { formatoClp } from '../lib/formato'
import type { ReporteMensual as DatosMensuales } from '../lib/tipos'
import { reporteMensual } from '../services/apiOptica'
import { Cargando, MensajeError } from './Comunes'

type Indicador = 'ventasClp' | 'costosClp' | 'utilidadClp'

const indicadores: { clave: Indicador; nombre: string; color: string }[] = [
  { clave: 'ventasClp', nombre: 'Ventas', color: 'bg-marca-600' },
  { clave: 'costosClp', nombre: 'Costos', color: 'bg-slate-500' },
  { clave: 'utilidadClp', nombre: 'Utilidad', color: 'bg-emerald-600' },
]

const nombreMes = (mes: string, abreviado = false) =>
  new Intl.DateTimeFormat('es-CL', {
    month: abreviado ? 'short' : 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${mes}-01T12:00:00Z`))

const ReporteMensual = ({ revision }: { revision: number }) => {
  const [indicador, setIndicador] = useState<Indicador>('ventasClp')
  const [datos, setDatos] = useState<DatosMensuales | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError(null)
    reporteMensual()
      .then((reporte) => { if (vigente) setDatos(reporte) })
      .catch((ex) => { if (vigente) setError(ex) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [revision, intento])

  const indice = indicadores.findIndex((item) => item.clave === indicador)
  const seleccionado = indicadores[indice]
  const siguiente = indicadores[(indice + 1) % indicadores.length]
  const valores = datos?.meses.map((mes) => mes[indicador]) ?? []
  const minimo = Math.min(0, ...valores)
  const maximo = Math.max(0, ...valores)
  const rango = maximo - minimo || 1
  const cero = (-minimo / rango) * 100
  return (
    <section className="tarjeta grid gap-4 p-4 sm:p-5" aria-labelledby="titulo-mensual">
      <div>
        <h2 id="titulo-mensual" className="text-lg font-bold text-slate-900">Evolución mensual</h2>
        <p className="text-sm text-slate-500">
          Órdenes confirmadas, excluyendo anuladas; no incluye pagos como ventas.
        </p>
      </div>

      {error != null && <MensajeError error={error} onReintentar={() => setIntento((actual) => actual + 1)} />}
      {cargando && <Cargando texto="Cargando evolución mensual…" />}

      {datos && !cargando && error == null && (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-slate-600" aria-live="polite">
              Últimos 12 meses · {seleccionado.nombre}
            </p>
            <p className="text-xs text-slate-500">Haz clic en el gráfico para cambiar el indicador.</p>
          </div>
          <div className="overflow-x-auto">
            <button type="button"
              className="block w-full min-w-[700px] rounded-lg p-1 text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-marca-600"
              aria-label={`Gráfico de ${seleccionado.nombre}. Cambiar a ${siguiente.nombre}`}
              onClick={() => setIndicador(siguiente.clave)}>
              <span className="flex justify-between text-xs text-slate-500">
                <span>Máximo: {formatoClp(maximo)}</span>
                {minimo < 0 && <span>Mínimo: {formatoClp(minimo)}</span>}
              </span>
              <span className="mt-2 grid grid-cols-12 gap-1">
                {datos.meses.map((mes) => {
                  const valor = mes[indicador]
                  const base = valor < 0 ? ((valor - minimo) / rango) * 100 : cero
                  return (
                    <span key={mes.mes} className="min-w-0 px-1 pb-1 text-center"
                      title={`${nombreMes(mes.mes)} · ${seleccionado.nombre}: ${formatoClp(valor)}`}>
                      <span className="relative block h-52">
                        <span className="absolute inset-x-0 border-t border-slate-300" style={{ bottom: `${cero}%` }} />
                        <span className={`absolute inset-x-2 rounded-t ${valor < 0 ? 'bg-rose-500' : seleccionado.color}`}
                          style={{ bottom: `${base}%`, height: `${Math.abs(valor) / rango * 100}%`, minHeight: valor === 0 ? 0 : 2 }} />
                      </span>
                      <span className="mt-2 block truncate text-xs capitalize text-slate-600">{nombreMes(mes.mes, true)}</span>
                      <span className="block truncate text-[10px] font-semibold text-slate-700">{formatoClp(valor)}</span>
                    </span>
                  )
                })}
              </span>
            </button>
          </div>
          <table className="sr-only">
            <caption>Valores mensuales de {seleccionado.nombre}</caption>
            <thead><tr><th>Mes</th><th>{seleccionado.nombre}</th></tr></thead>
            <tbody>
              {datos.meses.map((mes) => (
                <tr key={mes.mes}><th scope="row">{nombreMes(mes.mes)}</th><td>{formatoClp(mes[indicador])}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}

export default ReporteMensual
