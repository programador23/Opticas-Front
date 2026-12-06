import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Aviso, Cargando, MensajeError } from '../components/Comunes'
import { formatoClp, formatoFecha } from '../lib/formato'
import { useSesion } from '../lib/SesionContexto'
import { resumenInicio, type Inicio } from '../services/apiInicio'

/** "1 orden con saldo" / "3 órdenes con saldo", sin paréntesis. */
const plural = (cantidad: number, singular: string, varios: string) =>
  `${cantidad} ${cantidad === 1 ? singular : varios}`

const Tarjeta = ({
  etiqueta,
  valor,
  detalle,
  tono = 'neutro',
  ruta,
}: {
  etiqueta: string
  valor: string
  detalle?: string
  tono?: 'neutro' | 'exito' | 'alerta' | 'peligro'
  ruta?: string
}) => {
  const tonos = {
    neutro: 'border-slate-200 bg-white',
    exito: 'border-emerald-200 bg-emerald-50',
    alerta: 'border-amber-200 bg-amber-50',
    peligro: 'border-rose-200 bg-rose-50',
  }
  const contenido = (
    <>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-slate-500">{detalle}</p>}
    </>
  )
  return ruta ? (
    <Link
      to={ruta}
      className={`rounded-xl border p-4 transition hover:shadow-sm ${tonos[tono]}`}
    >
      {contenido}
    </Link>
  ) : (
    <div className={`rounded-xl border p-4 ${tonos[tono]}`}>{contenido}</div>
  )
}

const InicioPage = () => {
  const { sesion } = useSesion()
  const [datos, setDatos] = useState<Inicio | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    resumenInicio()
      .then(setDatos)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [])

  useEffect(cargar, [cargar])

  if (cargando) return <Cargando texto="Cargando el resumen del día…" />
  if (error != null) return <MensajeError error={error} onReintentar={cargar} />
  if (!datos) return null

  const saludo = sesion?.nombre?.split(' ')[0] ?? ''

  return (
    <div className="grid gap-5">
      <header className="border-b border-slate-200 pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-700">
          {formatoFecha(datos.fecha)}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
          {saludo ? `Hola, ${saludo}` : 'Resumen del día'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Resumen de la operación de hoy.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tarjeta
          etiqueta="Cobrado hoy"
          valor={formatoClp(datos.cobradoHoyClp)}
          detalle={plural(datos.pagosHoy, 'pago registrado', 'pagos registrados')}
          tono="exito"
          ruta="/inventario-caja"
        />
        <Tarjeta
          etiqueta="Por cobrar"
          valor={formatoClp(datos.porCobrarClp)}
          detalle={plural(datos.ordenesPorCobrar, 'orden con saldo', 'órdenes con saldo')}
          tono={datos.porCobrarClp > 0 ? 'alerta' : 'neutro'}
          ruta="/taller"
        />
        <Tarjeta
          etiqueta="Órdenes atrasadas"
          valor={String(datos.ordenesAtrasadas)}
          detalle="Con la fecha de entrega vencida"
          tono={datos.ordenesAtrasadas > 0 ? 'peligro' : 'neutro'}
          ruta="/taller"
        />
        <Tarjeta
          etiqueta="Stock bajo"
          valor={String(datos.productosStockBajo)}
          detalle="En o bajo el stock mínimo"
          tono={datos.productosStockBajo > 0 ? 'alerta' : 'neutro'}
          ruta="/inventario-caja"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Tarjeta
          etiqueta="Cotizaciones"
          valor={String(datos.cotizacionesVigentes)}
          detalle="Vencen a las 24 horas"
          ruta="/taller"
        />
        <Tarjeta
          etiqueta="Citas de hoy"
          valor={String(datos.citasHoy)}
          detalle="Agendadas para hoy"
          ruta="/agenda"
        />
        <Tarjeta
          etiqueta="Listos para entregar"
          valor={String(datos.listasParaEntrega.length)}
          detalle="Esperando que el cliente las retire"
          ruta="/taller"
        />
      </div>

      {datos.atrasadas.length > 0 && (
        <section className="tarjeta rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Órdenes atrasadas</h2>
            <Link to="/taller" className="text-xs font-semibold text-brand-700 hover:underline">
              Ver tablero
            </Link>
          </div>
          <div className="grid gap-2">
            {datos.atrasadas.map((orden) => (
              <div
                key={orden.id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2"
              >
                <span className="text-sm font-bold text-slate-900">N° {orden.numeroOrden}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                  {orden.clienteNombre}
                </span>
                <span className="rounded bg-white px-1.5 py-0.5 text-xs font-semibold text-rose-700">
                  {plural(orden.diasAtraso, 'día de atraso', 'días de atraso')}
                </span>
                {orden.saldoClp > 0 && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-900">
                    Saldo {formatoClp(orden.saldoClp)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {datos.listasParaEntrega.length > 0 && (
        <section className="tarjeta rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Listos para entregar</h2>
            <Link to="/taller" className="text-xs font-semibold text-brand-700 hover:underline">
              Ver tablero
            </Link>
          </div>
          <div className="grid gap-2">
            {datos.listasParaEntrega.map((orden) => (
              <div
                key={orden.id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2"
              >
                <span className="text-sm font-bold text-slate-900">N° {orden.numeroOrden}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                  {orden.clienteNombre}
                </span>
                {orden.saldoClp > 0 ? (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-900">
                    Saldo {formatoClp(orden.saldoClp)}
                  </span>
                ) : (
                  <span className="rounded bg-white px-1.5 py-0.5 text-xs font-semibold text-emerald-700">
                    Pagado
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {datos.proximasCitas.length > 0 && (
        <section className="tarjeta rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Citas de hoy</h2>
            <Link to="/agenda" className="text-xs font-semibold text-brand-700 hover:underline">
              Ver agenda
            </Link>
          </div>
          <div className="grid gap-2">
            {datos.proximasCitas.map((cita) => (
              <div
                key={cita.id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <span className="rounded bg-white px-1.5 py-0.5 text-xs font-bold text-slate-700">
                  {cita.hora}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                  {cita.clienteNombre}
                </span>
                <span className="truncate text-xs text-slate-500">{cita.profesionalNombre}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {datos.ordenesAtrasadas === 0 &&
        datos.listasParaEntrega.length === 0 &&
        datos.proximasCitas.length === 0 && (
          <Aviso tipo="exito">
            Sin órdenes atrasadas ni citas pendientes para hoy.
          </Aviso>
        )}
    </div>
  )
}

export default InicioPage
