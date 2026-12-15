import { useCallback, useEffect, useState } from 'react'
import { useSesion } from '../lib/SesionContexto'
import {
  actualizarPlan,
  crearPlan,
  desactivarPlan,
  historialPlan,
  listarPlanesAdmin,
} from '../services/apiSuscripciones'
import { ErrorApi } from '../services/clienteHttp'
import { formatoClp, formatoFechaHora } from '../lib/formato'
import {
  Aviso,
  Cargando,
  EstadoVacio,
  MensajeError,
  MensajeVacio,
  Modal,
  ModalConfirmacion,
} from '../components/Comunes'
import type { Plan, PlanHistorial, SolicitudPlan } from '../lib/tipos'

const formularioVacio: SolicitudPlan = {
  codigo: '',
  nombre: '',
  descripcion: '',
  precioMensualClp: 0,
  precioAnualClp: 0,
  permanente: false,
  precioPermanenteClp: null,
  maxUsuarios: null,
  maxSucursales: null,
  precioSucursalExtraClp: null,
  destacado: false,
  orden: 0,
  activo: true,
  ofertaMensualClp: null,
  ofertaAnualClp: null,
  ofertaHasta: null,
}

const PlanesPage = () => {
  const { esMaster } = useSesion()
  const [planes, setPlanes] = useState<Plan[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const [modalAbierto, setModalAbierto] = useState(false)
  const [planADesactivar, setPlanADesactivar] = useState<Plan | null>(null)
  const [desactivando, setDesactivando] = useState(false)
  const [planEnEdicion, setPlanEnEdicion] = useState<Plan | null>(null)
  const [formulario, setFormulario] = useState<SolicitudPlan>(formularioVacio)
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  const [planDeHistorial, setPlanDeHistorial] = useState<Plan | null>(null)
  const [historial, setHistorial] = useState<PlanHistorial[]>([])
  const [cargandoHistorial, setCargandoHistorial] = useState(false)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    listarPlanesAdmin()
      .then(setPlanes)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [])

  useEffect(() => {
    if (esMaster) cargar()
  }, [esMaster, cargar])

  const abrirFormulario = () => {
    setPlanEnEdicion(null)
    setFormulario({ ...formularioVacio, orden: planes.length + 1 })
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  const abrirEdicion = (plan: Plan) => {
    setPlanEnEdicion(plan)
    setFormulario({
      codigo: plan.codigo,
      nombre: plan.nombre,
      descripcion: plan.descripcion ?? '',
      precioMensualClp: plan.precioMensualClp,
      precioAnualClp: plan.precioAnualClp,
      permanente: plan.permanente,
      precioPermanenteClp: plan.precioPermanenteClp ?? null,
      maxUsuarios: plan.maxUsuarios ?? null,
      maxSucursales: plan.maxSucursales ?? null,
      precioSucursalExtraClp: plan.precioSucursalExtraClp ?? null,
      destacado: plan.destacado,
      orden: plan.orden,
      activo: plan.activo,
      ofertaMensualClp: plan.ofertaMensualClp ?? null,
      ofertaAnualClp: plan.ofertaAnualClp ?? null,
      ofertaHasta: plan.ofertaHasta ?? null,
    })
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  const cerrarFormulario = () => {
    setModalAbierto(false)
    setPlanEnEdicion(null)
  }

  const actualizar = <K extends keyof SolicitudPlan>(campo: K, valor: SolicitudPlan[K]) =>
    setFormulario((actual) => ({ ...actual, [campo]: valor }))

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setGuardando(true)
    setErrorFormulario(null)
    try {
      const cuerpo: SolicitudPlan = {
        ...formulario,
        codigo: formulario.codigo.trim().toUpperCase(),
        nombre: formulario.nombre.trim(),
        descripcion: formulario.descripcion?.trim() || undefined,
        precioPermanenteClp: formulario.permanente
          ? (formulario.precioPermanenteClp ?? null)
          : null,
        ofertaMensualClp: formulario.permanente ? null : formulario.ofertaMensualClp,
        ofertaAnualClp: formulario.permanente ? null : formulario.ofertaAnualClp,
        ofertaHasta: formulario.permanente ? null : formulario.ofertaHasta || null,
        precioSucursalExtraClp: formulario.permanente
          ? null
          : (formulario.precioSucursalExtraClp ?? null),
      }
      if (planEnEdicion) {
        const actualizado = await actualizarPlan(planEnEdicion.id, cuerpo)
        setAviso(`Plan "${actualizado.nombre}" actualizado correctamente`)
      } else {
        const creado = await crearPlan(cuerpo)
        setAviso(`Plan "${creado.nombre}" creado correctamente`)
      }
      cerrarFormulario()
      cargar()
    } catch (ex) {
      setErrorFormulario(
        ex instanceof ErrorApi
          ? ex.mensaje
          : planEnEdicion
            ? 'No fue posible actualizar el plan'
            : 'No fue posible crear el plan',
      )
    } finally {
      setGuardando(false)
    }
  }

  const desactivar = async (plan: Plan) => {
    setPlanADesactivar(plan)
  }

  const desactivarConfirmado = async () => {
    if (!planADesactivar) return
    const plan = planADesactivar
    setDesactivando(true)
    try {
      const desactivado = await desactivarPlan(plan.id)
      setAviso(`Plan "${desactivado.nombre}" desactivado`)
      setPlanADesactivar(null)
      cargar()
    } catch (ex) {
      setError(ex)
    } finally {
      setDesactivando(false)
    }
  }

  const abrirHistorial = async (plan: Plan) => {
    setPlanDeHistorial(plan)
    setCargandoHistorial(true)
    setHistorial([])
    try {
      setHistorial(await historialPlan(plan.id))
    } catch (ex) {
      setError(ex)
    } finally {
      setCargandoHistorial(false)
    }
  }

  if (!esMaster) {
    return (
      <Aviso tipo="alerta">
        Esta sección está disponible solo para el administrador master.
      </Aviso>
    )
  }

  return (
    <div className="grid gap-4">
      <div className="encabezado-pagina">
        <div className="min-w-0">
          <h1 className="titulo-pagina">Planes</h1>
          <p className="descripcion-pagina">
            Ajuste precios, ofertas, límites de usuarios y sucursales. Los cambios no alteran las
            suscripciones ya contratadas.
          </p>
        </div>
        <button type="button" className="boton-primario" onClick={abrirFormulario}>
          Nuevo plan
        </button>
      </div>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {error != null && <MensajeError error={error} onReintentar={cargar} />}

      {cargando ? (
        <Cargando texto="Cargando planes…" />
      ) : planes.length === 0 ? (
        <EstadoVacio
          titulo="Aún no hay planes registrados"
          descripcion="Los planes definen el precio mensual y los límites de cada óptica. Cree el primero para poder suscribir clientes."
          accion={{ etiqueta: 'Crear el primer plan', onClick: abrirFormulario }}
        />
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Plan</th>
                <th>Mensual</th>
                <th>Anual</th>
                <th className="hidden xl:table-cell">Usuarios</th>
                <th className="hidden xl:table-cell">Sucursales</th>
                <th className="hidden lg:table-cell">Oferta</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {planes.map((plan) => (
                <tr key={plan.id}>
                  <td>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {plan.nombre}
                        {plan.destacado && (
                          <span className="chip ml-2 bg-brand-50 text-brand-700 ring-brand-200">
                            Destacado
                          </span>
                        )}
                        {plan.permanente && (
                          <span className="chip ml-2 bg-violet-50 text-violet-700 ring-violet-200">
                            Permanente
                          </span>
                        )}
                      </p>
                      <p className="font-mono text-xs text-slate-500">{plan.codigo}</p>
                    </div>
                  </td>
                  {plan.permanente ? (
                    <td colSpan={2} className="whitespace-nowrap">
                      <p className="text-slate-900">
                        {formatoClp(plan.precioPermanenteClp ?? 0)}
                      </p>
                      <p className="text-xs text-slate-500">Pago único · no vence</p>
                    </td>
                  ) : (
                    <>
                      <td className="whitespace-nowrap">
                        <p className="text-slate-900">{formatoClp(plan.precioMensualClp)}</p>
                        {plan.ofertaMensualClp != null && (
                          <p className="text-xs font-semibold text-emerald-600">
                            {formatoClp(plan.ofertaMensualClp)}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        <p className="text-slate-900">{formatoClp(plan.precioAnualClp)}</p>
                        {plan.ofertaAnualClp != null && (
                          <p className="text-xs font-semibold text-emerald-600">
                            {formatoClp(plan.ofertaAnualClp)}
                          </p>
                        )}
                      </td>
                    </>
                  )}
                  <td className="hidden whitespace-nowrap xl:table-cell">
                    {plan.maxUsuarios == null ? 'Ilimitados' : plan.maxUsuarios}
                  </td>
                  <td className="hidden whitespace-nowrap xl:table-cell">
                    <p>{plan.maxSucursales == null ? 'Ilimitadas' : plan.maxSucursales}</p>
                    {plan.precioSucursalExtraClp != null && (
                      <p className="text-xs text-slate-500">
                        +{formatoClp(plan.precioSucursalExtraClp)} por extra/mes
                      </p>
                    )}
                  </td>
                  <td className="hidden whitespace-nowrap lg:table-cell">
                    {plan.permanente ||
                    (plan.ofertaMensualClp == null && plan.ofertaAnualClp == null) ? (
                      <span className="text-slate-400">—</span>
                    ) : plan.ofertaVigente ? (
                      <div className="min-w-0">
                        <span className="chip bg-emerald-50 text-emerald-700 ring-emerald-200">
                          Vigente
                        </span>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {plan.ofertaHasta ? `Hasta ${plan.ofertaHasta}` : 'Permanente'}
                        </p>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <span className="chip bg-slate-100 text-slate-600 ring-slate-200">
                          Vencida
                        </span>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {plan.ofertaHasta ? `Hasta ${plan.ofertaHasta}` : '—'}
                        </p>
                      </div>
                    )}
                  </td>
                  <td>
                    <span
                      className={`chip ${
                        plan.activo
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-rose-50 text-rose-700 ring-rose-200'
                      }`}
                    >
                      {plan.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => abrirEdicion(plan)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => void abrirHistorial(plan)}
                      >
                        Historial
                      </button>
                      {plan.activo && (
                        <button
                          type="button"
                          className="boton-mini-peligro"
                          onClick={() => void desactivar(plan)}
                        >
                          Desactivar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        abierto={modalAbierto}
        titulo={planEnEdicion ? 'Editar plan' : 'Nuevo plan'}
        onCerrar={cerrarFormulario}
      >
        <form className="grid gap-3" onSubmit={guardar}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="codigo">
                Código
              </label>
              <input
                id="codigo"
                className="campo font-mono uppercase"
                value={formulario.codigo}
                onChange={(evento) => actualizar('codigo', evento.target.value.toUpperCase())}
                pattern="^[A-Z0-9_]{3,30}$"
                maxLength={30}
                required
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="nombre">
                Nombre
              </label>
              <input
                id="nombre"
                className="campo"
                value={formulario.nombre}
                onChange={(evento) => actualizar('nombre', evento.target.value)}
                maxLength={80}
                required
              />
            </div>
          </div>

          <div>
            <label className="etiqueta" htmlFor="descripcion">
              Descripción
            </label>
            <textarea
              id="descripcion"
              className="campo"
              rows={2}
              maxLength={300}
              value={formulario.descripcion ?? ''}
              onChange={(evento) => actualizar('descripcion', evento.target.value)}
            />
          </div>

          <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={formulario.permanente}
              onChange={(evento) => actualizar('permanente', evento.target.checked)}
            />
            <span>
              <span className="font-semibold text-slate-900">Plan permanente</span>
              <span className="block text-xs text-slate-500">
                Se cobra una sola vez y no vence. No tiene precio mensual ni anual.
              </span>
            </span>
          </label>

          {formulario.permanente ? (
            <div>
              <label className="etiqueta" htmlFor="precioPermanenteClp">
                Precio permanente (CLP)
              </label>
              <input
                id="precioPermanenteClp"
                type="number"
                min={1}
                className="campo"
                placeholder="Pago único"
                value={formulario.precioPermanenteClp ?? ''}
                onChange={(evento) =>
                  actualizar(
                    'precioPermanenteClp',
                    evento.target.value === '' ? null : Number(evento.target.value),
                  )
                }
                required
              />
              <p className="mt-1 text-xs text-slate-500">
                Se cobra una sola vez al contratar. La suscripción queda activa sin fecha de
                término.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="etiqueta" htmlFor="precioMensualClp">
                  Precio mensual (CLP)
                </label>
                <input
                  id="precioMensualClp"
                  type="number"
                  min={0}
                  className="campo"
                  value={formulario.precioMensualClp}
                  onChange={(evento) =>
                    actualizar('precioMensualClp', Number(evento.target.value))
                  }
                  required
                />
              </div>
              <div>
                <label className="etiqueta" htmlFor="precioAnualClp">
                  Precio anual (CLP)
                </label>
                <input
                  id="precioAnualClp"
                  type="number"
                  min={0}
                  className="campo"
                  value={formulario.precioAnualClp}
                  onChange={(evento) => actualizar('precioAnualClp', Number(evento.target.value))}
                  required
                />
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="maxUsuarios">
                Máximo de usuarios
              </label>
              <input
                id="maxUsuarios"
                type="number"
                min={1}
                className="campo"
                placeholder="Vacío = ilimitados"
                value={formulario.maxUsuarios ?? ''}
                onChange={(evento) =>
                  actualizar(
                    'maxUsuarios',
                    evento.target.value === '' ? null : Number(evento.target.value),
                  )
                }
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="maxSucursales">
                Sucursales incluidas
              </label>
              <input
                id="maxSucursales"
                type="number"
                min={1}
                className="campo"
                placeholder="Vacío = ilimitadas"
                value={formulario.maxSucursales ?? ''}
                onChange={(evento) => {
                  const valor =
                    evento.target.value === '' ? null : Number(evento.target.value)
                  setFormulario((actual) => ({
                    ...actual,
                    maxSucursales: valor,
                    precioSucursalExtraClp: valor == null ? null : actual.precioSucursalExtraClp,
                  }))
                }}
              />
            </div>
            {!formulario.permanente && (
              <div>
                <label className="etiqueta" htmlFor="precioSucursalExtraClp">
                  Precio por sucursal extra (CLP/mes)
                </label>
                <input
                  id="precioSucursalExtraClp"
                  type="number"
                  min={1}
                  className="campo"
                  placeholder="Vacío = sin cobro"
                  value={formulario.precioSucursalExtraClp ?? ''}
                  disabled={formulario.maxSucursales == null}
                  onChange={(evento) =>
                    actualizar(
                      'precioSucursalExtraClp',
                      evento.target.value === '' ? null : Number(evento.target.value),
                    )
                  }
                />
                <p className="mt-1 text-xs text-slate-500">
                  {formulario.maxSucursales == null
                    ? 'Indique primero cuántas sucursales incluye el plan.'
                    : 'Se cobra por cada sucursal sobre las incluidas. Solo informativo: no se suma al pago en línea.'}
                </p>
              </div>
            )}
            <div>
              <label className="etiqueta" htmlFor="orden">
                Orden
              </label>
              <input
                id="orden"
                type="number"
                min={0}
                className="campo"
                value={formulario.orden}
                onChange={(evento) => actualizar('orden', Number(evento.target.value))}
                required
              />
            </div>
          </div>

          {!formulario.permanente && (
            <>
          <hr className="my-1 border-slate-200" />
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Oferta (opcional)
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="ofertaMensualClp">
                Oferta mensual (CLP)
              </label>
              <input
                id="ofertaMensualClp"
                type="number"
                min={0}
                className="campo"
                placeholder="Vacío = sin oferta"
                value={formulario.ofertaMensualClp ?? ''}
                onChange={(evento) =>
                  actualizar(
                    'ofertaMensualClp',
                    evento.target.value === '' ? null : Number(evento.target.value),
                  )
                }
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="ofertaAnualClp">
                Oferta anual (CLP)
              </label>
              <input
                id="ofertaAnualClp"
                type="number"
                min={0}
                className="campo"
                placeholder="Vacío = sin oferta"
                value={formulario.ofertaAnualClp ?? ''}
                onChange={(evento) =>
                  actualizar(
                    'ofertaAnualClp',
                    evento.target.value === '' ? null : Number(evento.target.value),
                  )
                }
              />
            </div>
          </div>

          <div>
            <label className="etiqueta" htmlFor="ofertaHasta">
              Oferta válida hasta
            </label>
            <input
              id="ofertaHasta"
              type="date"
              className="campo"
              value={formulario.ofertaHasta ?? ''}
              onChange={(evento) => actualizar('ofertaHasta', evento.target.value || null)}
            />
            <p className="mt-1 text-xs text-slate-500">
              Vacío con oferta cargada significa oferta permanente.
            </p>
          </div>
            </>
          )}

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={formulario.destacado}
                onChange={(evento) => actualizar('destacado', evento.target.checked)}
              />
              Destacado
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={formulario.activo}
                onChange={(evento) => actualizar('activo', evento.target.checked)}
              />
              Activo
            </label>
          </div>

          {errorFormulario && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorFormulario}
            </p>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <button type="button" className="boton-secundario" onClick={cerrarFormulario}>
              Cancelar
            </button>
            <button type="submit" className="boton-primario" disabled={guardando}>
              {guardando
                ? 'Guardando…'
                : planEnEdicion
                  ? 'Guardar cambios'
                  : 'Crear plan'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        abierto={planDeHistorial !== null}
        titulo={`Historial de ${planDeHistorial?.nombre ?? ''}`}
        onCerrar={() => setPlanDeHistorial(null)}
      >
        {cargandoHistorial ? (
          <Cargando texto="Cargando historial…" />
        ) : historial.length === 0 ? (
          <MensajeVacio>Este plan no tiene cambios registrados.</MensajeVacio>
        ) : (
          <div className="grid gap-2">
            {historial.map((cambio) => (
              <div
                key={cambio.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-mono text-xs font-semibold text-slate-700">
                    {cambio.campo}
                  </p>
                  <p className="text-xs text-slate-500">{formatoFechaHora(cambio.creadaEn)}</p>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  <span className="text-rose-600 line-through">
                    {cambio.valorAnterior ?? '—'}
                  </span>
                  {' → '}
                  <span className="font-semibold text-emerald-700">
                    {cambio.valorNuevo ?? '—'}
                  </span>
                </p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ModalConfirmacion
        abierto={planADesactivar !== null}
        titulo="Desactivar plan"
        mensaje={
          <>
            El plan <strong>{planADesactivar?.nombre}</strong> dejará de estar disponible para
            nuevas suscripciones.
          </>
        }
        detalle="Las ópticas que ya lo tienen contratado mantienen su suscripción vigente hasta el próximo vencimiento."
        advertencia="Esta acción no se puede deshacer desde la interfaz: para reactivarlo debe editar el plan y volver a marcarlo como activo."
        textoConfirmar="Desactivar plan"
        confirmando={desactivando}
        onConfirmar={desactivarConfirmado}
        onCerrar={() => setPlanADesactivar(null)}
      />
    </div>
  )
}

export default PlanesPage
