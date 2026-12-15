import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useSesion } from '../lib/SesionContexto'
import { formatoClp, formatoFecha, formatoFechaHora } from '../lib/formato'
import { listarPlanes } from '../services/apiSuscripciones'
import { iniciarCheckout, obtenerPago, simularAprobacion } from '../services/apiPagos'
import { ErrorApi } from '../services/clienteHttp'
import { Aviso, Cargando, MensajeError } from '../components/Comunes'
import type { CicloSuscripcion, Pago, Plan } from '../lib/tipos'

const ETIQUETAS_ESTADO_PAGO: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  APROBADO: 'Aprobado',
  RECHAZADO: 'Rechazado',
  CANCELADO: 'Cancelado',
  EXPIRADO: 'Expirado',
}

const CLASES_ESTADO_PAGO: Record<string, string> = {
  PENDIENTE: 'bg-amber-50 text-amber-700 ring-amber-200',
  APROBADO: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  RECHAZADO: 'bg-rose-50 text-rose-700 ring-rose-200',
  CANCELADO: 'bg-slate-100 text-slate-600 ring-slate-200',
  EXPIRADO: 'bg-slate-100 text-slate-600 ring-slate-200',
}

/** Precio que se cobrara: la oferta vigente si existe, si no el de lista. */
const precioDe = (plan: Plan, ciclo: CicloSuscripcion) => {
  if (plan.permanente) return plan.precioPermanenteClp ?? 0
  const lista = ciclo === 'ANUAL' ? plan.precioAnualClp : plan.precioMensualClp
  const oferta = ciclo === 'ANUAL' ? plan.ofertaAnualClp : plan.ofertaMensualClp
  return plan.ofertaVigente && oferta != null ? oferta : lista
}

const ETIQUETAS_CICLO: Record<CicloSuscripcion, string> = {
  MENSUAL: 'Mensual',
  ANUAL: 'Anual',
  PERMANENTE: 'Permanente',
}

/**
 * Pago de la suscripcion con Mercado Pago (Checkout Pro).
 *
 * <p>Sin credenciales configuradas el backend opera en modo simulado: en vez
 * de ir a Mercado Pago se muestra una pantalla de confirmacion local, para
 * poder probar el flujo completo.
 */
const PagoPage = () => {
  const { sesion } = useSesion()
  const navegar = useNavigate()
  const [parametros] = useSearchParams()
  const pagoId = parametros.get('pago')

  const [planes, setPlanes] = useState<Plan[]>([])
  const [cargandoPlanes, setCargandoPlanes] = useState(true)
  const [errorPlanes, setErrorPlanes] = useState<unknown>(null)

  const [planElegido, setPlanElegido] = useState<string>('')
  const [ciclo, setCiclo] = useState<CicloSuscripcion>('MENSUAL')
  const [iniciando, setIniciando] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const [pago, setPago] = useState<Pago | null>(null)
  const [cargandoPago, setCargandoPago] = useState(false)
  const [confirmando, setConfirmando] = useState(false)

  useEffect(() => {
    listarPlanes()
      .then((resultado) => {
        setPlanes(resultado)
        const destacado = resultado.find((plan) => plan.destacado) ?? resultado[0]
        if (destacado) setPlanElegido(destacado.codigo)
      })
      .catch(setErrorPlanes)
      .finally(() => setCargandoPlanes(false))
  }, [])

  const cargarPago = useCallback(() => {
    if (!pagoId) return
    setCargandoPago(true)
    obtenerPago(Number(pagoId))
      .then(setPago)
      .catch(setError)
      .finally(() => setCargandoPago(false))
  }, [pagoId])

  useEffect(() => {
    cargarPago()
  }, [cargarPago])

  const pagar = async () => {
    if (!planElegido) return
    setIniciando(true)
    setError(null)
    try {
      const plan = planes.find((opcion) => opcion.codigo === planElegido)
      const creado = await iniciarCheckout(planElegido, plan?.permanente ? undefined : ciclo)
      if (creado.urlCheckout && !creado.simulado) {
        window.location.href = creado.urlCheckout
        return
      }
      navegar(`/pago?pago=${creado.id}`)
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex : new Error('No fue posible iniciar el pago'))
    } finally {
      setIniciando(false)
    }
  }

  const confirmarSimulado = async () => {
    if (!pago) return
    setConfirmando(true)
    setError(null)
    try {
      const aprobado = await simularAprobacion(pago.id)
      setPago(aprobado)
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex : new Error('No fue posible confirmar el pago'))
    } finally {
      setConfirmando(false)
    }
  }

  if (pagoId) {
    if (cargandoPago) return <Cargando texto="Consultando el pago…" />

    return (
      <div className="mx-auto grid w-full max-w-xl gap-4">
        <header>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Pago de suscripción
          </p>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
            {pago ? `${pago.planNombre} · ${ETIQUETAS_CICLO[pago.ciclo]}` : 'Pago'}
          </h1>
        </header>

        {error != null && <MensajeError error={error} onReintentar={cargarPago} />}

        {pago && (
          <div className="tarjeta grid gap-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-slate-500">Estado</span>
              <span className={`chip ${CLASES_ESTADO_PAGO[pago.estado] ?? ''}`}>
                {ETIQUETAS_ESTADO_PAGO[pago.estado] ?? pago.estado}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-slate-500">Plan</span>
              <span className="text-sm font-semibold text-slate-900">
                {pago.planNombre}
                <span className="font-medium text-slate-500">
                  {' · '}
                  {ETIQUETAS_CICLO[pago.ciclo]}
                </span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-slate-500">Monto pagado</span>
              <span className="text-lg font-extrabold text-slate-900">
                {formatoClp(pago.montoClp)}
              </span>
            </div>

            {pago.descuentoClp > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-500">Descuento aplicado</span>
                <span className="text-sm font-semibold text-emerald-700">
                  −{formatoClp(pago.descuentoClp)}
                </span>
              </div>
            )}

            {pago.estado === 'APROBADO' && pago.ciclo === 'PERMANENTE' && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-500">Vigencia</span>
                <span className="text-sm font-semibold text-slate-900">Sin vencimiento</span>
              </div>
            )}

            {pago.estado === 'APROBADO' && pago.ciclo !== 'PERMANENTE' && pago.suscripcionFin && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-500">Vigente hasta</span>
                <span className="text-sm font-semibold text-slate-900">
                  {formatoFecha(pago.suscripcionFin)}
                </span>
              </div>
            )}

            {pago.estado === 'APROBADO' && pago.pagadoEn && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-500">Fecha del pago</span>
                <span className="text-sm text-slate-700">{formatoFechaHora(pago.pagadoEn)}</span>
              </div>
            )}

            {pago.estado === 'APROBADO' && pago.pagoExternoId && !pago.simulado && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-500">N° de operación</span>
                <span className="font-mono text-xs text-slate-600">{pago.pagoExternoId}</span>
              </div>
            )}

            {pago.estado === 'APROBADO' && (
              <Aviso tipo="exito">
                Pago aprobado. La suscripción de la óptica quedó activa
                {pago.ciclo === 'PERMANENTE'
                  ? ' de forma permanente, sin vencimiento.'
                  : pago.suscripcionFin
                    ? ` hasta el ${formatoFecha(pago.suscripcionFin)}`
                    : ''}
                .
              </Aviso>
            )}

            {pago.estado === 'PENDIENTE' && pago.simulado && (
              <>
                <Aviso tipo="alerta">
                  Modo simulado: no hay credenciales de Mercado Pago configuradas. Confirma el
                  pago para activar la suscripción y probar el flujo completo.
                </Aviso>
                <button
                  type="button"
                  className="boton-primario w-full"
                  onClick={confirmarSimulado}
                  disabled={confirmando}
                >
                  {confirmando ? 'Confirmando…' : 'Confirmar pago simulado'}
                </button>
              </>
            )}

            {pago.estado === 'PENDIENTE' && !pago.simulado && pago.urlCheckout && (
              <a className="boton-primario w-full text-center" href={pago.urlCheckout}>
                Ir a Mercado Pago
              </a>
            )}

            {(pago.estado === 'RECHAZADO' ||
              pago.estado === 'CANCELADO' ||
              pago.estado === 'EXPIRADO') && (
              <Aviso tipo="alerta">
                El pago no se completó. Puedes intentarlo nuevamente.
              </Aviso>
            )}

            <div className="flex flex-wrap gap-2">
              <Link to="/pago" className="boton-secundario flex-1 text-center">
                Pagar otro período
              </Link>
              <Link to="/meson" className="boton-secundario flex-1 text-center">
                Volver al sistema
              </Link>
            </div>
          </div>
        )}
      </div>
    )
  }

  if (cargandoPlanes) return <Cargando texto="Cargando planes…" />

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Suscripción
        </p>
        <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
          Pagar o renovar el plan
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {sesion?.opticaNombre
            ? `Óptica ${sesion.opticaNombre}. El cobro se hace por sucursal.`
            : 'El cobro se hace por sucursal.'}
        </p>
      </header>

      {errorPlanes != null && <MensajeError error={errorPlanes} />}

      {planes.some((plan) => !plan.permanente) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Ciclo
          </span>
          {(['MENSUAL', 'ANUAL'] as CicloSuscripcion[]).map((opcion) => (
            <button
              key={opcion}
              type="button"
              onClick={() => setCiclo(opcion)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                ciclo === opcion
                  ? 'bg-brand-600 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {ETIQUETAS_CICLO[opcion]}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {planes.map((plan) => {
          const precio = precioDe(plan, ciclo)
          const lista = plan.permanente
            ? precio
            : ciclo === 'ANUAL'
              ? plan.precioAnualClp
              : plan.precioMensualClp
          const elegido = planElegido === plan.codigo
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => setPlanElegido(plan.codigo)}
              className={`rounded-xl border p-4 text-left transition ${
                elegido
                  ? 'border-brand-500 bg-white shadow-lg ring-2 ring-brand-400'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <p className="text-xs font-bold uppercase tracking-wide text-brand-700">
                {plan.nombre}
                {plan.permanente && (
                  <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700">
                    Permanente
                  </span>
                )}
              </p>
              <p className="mt-1 text-lg font-extrabold text-slate-900">
                {formatoClp(precio)}
                <span className="text-xs font-medium text-slate-500">
                  {' '}
                  {plan.permanente ? 'pago único' : `/${ciclo === 'ANUAL' ? 'año' : 'mes'}`}
                </span>
              </p>
              {precio < lista && (
                <p className="text-[11px] font-semibold text-emerald-700">
                  Antes {formatoClp(lista)}
                </p>
              )}
              {plan.permanente && (
                <p className="text-[11px] font-semibold text-violet-700">Sin vencimiento</p>
              )}
              <p className="mt-2 text-xs leading-snug text-slate-600">
                {plan.maxUsuarios == null
                  ? 'Usuarios ilimitados'
                  : `Hasta ${plan.maxUsuarios} usuarios`}
              </p>
              <p className="text-xs leading-snug text-slate-600">
                {plan.maxSucursales == null
                  ? 'Sucursales ilimitadas'
                  : `${plan.maxSucursales} ${plan.maxSucursales === 1 ? 'sucursal incluida' : 'sucursales incluidas'}`}
              </p>
              {plan.precioSucursalExtraClp != null && (
                <p className="text-[11px] leading-snug text-slate-500">
                  +{formatoClp(plan.precioSucursalExtraClp)} por sucursal extra/mes
                </p>
              )}
            </button>
          )
        })}
      </div>

      {error != null && <MensajeError error={error} />}

      <button
        type="button"
        className="boton-primario w-full"
        onClick={pagar}
        disabled={iniciando || !planElegido}
      >
        {iniciando ? 'Iniciando pago…' : 'Continuar al pago'}
      </button>

      <p className="text-center text-xs text-slate-500">
        El pago se procesa en Mercado Pago. No almacenamos datos de tarjeta.
      </p>
    </div>
  )
}

export default PagoPage
