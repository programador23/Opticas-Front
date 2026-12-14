import { Link } from 'react-router-dom'
import { formatoFecha } from '../lib/formato'
import { useSuscripcion } from '../lib/useSuscripcion'

const ETIQUETAS_ESTADO_SUSCRIPCION: Record<string, string> = {
  PRUEBA: 'Prueba',
  ACTIVA: 'Activa',
  VENCIDA: 'Vencida',
  CANCELADA: 'Cancelada',
}

const CLASES_ESTADO_SUSCRIPCION: Record<string, string> = {
  PRUEBA: 'bg-sky-50 text-sky-700 ring-sky-200',
  ACTIVA: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  VENCIDA: 'bg-rose-50 text-rose-700 ring-rose-200',
  CANCELADA: 'bg-slate-100 text-slate-600 ring-slate-200',
}

/**
 * Resumen de la suscripcion de la optica activa. Lo ve el administrador de
 * la optica, que de otro modo no tiene forma de saber cuando vence.
 */
const ResumenSuscripcion = () => {
  const { suscripcion, cargando } = useSuscripcion()

  if (cargando) {
    return (
      <div className="mx-3 mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Suscripción
        </p>
        <p className="mt-1 text-xs text-slate-500">Cargando…</p>
      </div>
    )
  }

  if (!suscripcion) return null

  const permanente = suscripcion.ciclo === 'PERMANENTE' || suscripcion.fin == null
  const dias = suscripcion.diasRestantes
  const porVencer = !permanente && dias != null && dias <= 5
  const venceHoy = !permanente && dias === 0

  return (
    <div className="mx-3 mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Suscripción
        </p>
        <span className={`chip ${CLASES_ESTADO_SUSCRIPCION[suscripcion.estado] ?? ''}`}>
          {ETIQUETAS_ESTADO_SUSCRIPCION[suscripcion.estado] ?? suscripcion.estado}
        </span>
      </div>

      <p className="mt-1 truncate text-sm font-semibold text-slate-900">
        {suscripcion.planNombre}
        <span className="text-xs font-medium text-slate-500">
          {' · '}
          {suscripcion.ciclo === 'ANUAL'
            ? 'Anual'
            : suscripcion.ciclo === 'PERMANENTE'
              ? 'Permanente'
              : 'Mensual'}
        </span>
      </p>

      {permanente ? (
        <p className="mt-0.5 text-xs text-slate-500">Sin vencimiento</p>
      ) : (
        <>
          <p className="mt-0.5 text-xs text-slate-500">
            Vence el {formatoFecha(suscripcion.fin ?? '')}
          </p>

          <p
            className={`mt-1 text-xs font-semibold ${
              porVencer ? 'text-rose-600' : 'text-slate-600'
            }`}
          >
            {venceHoy
              ? 'Vence hoy'
              : dias === 1
                ? 'Queda 1 día'
                : `Quedan ${dias} días`}
          </p>
        </>
      )}

      {porVencer && (
        <p className="mt-1 text-[11px] leading-snug text-rose-600">
          Renueva ahora para no perder el acceso.
        </p>
      )}

      {!permanente && (
        <Link
          to="/pago"
          className="mt-2 block rounded-lg bg-brand-600 px-3 py-1.5 text-center text-xs font-semibold text-white transition hover:bg-brand-700"
        >
          {suscripcion.estado === 'PRUEBA' ? 'Contratar plan' : 'Renovar plan'}
        </Link>
      )}
    </div>
  )
}

export default ResumenSuscripcion
