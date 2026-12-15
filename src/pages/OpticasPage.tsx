import { useCallback, useEffect, useRef, useState } from 'react'
import { useSesion } from '../lib/SesionContexto'
import {
  actualizarOptica,
  crearOptica,
  eliminarOptica,
  listarOpticas,
  quitarLogoOptica,
  subirLogoOptica,
  urlLogoOptica,
} from '../services/apiClientes'
import { activarSuscripcion, listarPlanes } from '../services/apiSuscripciones'
import { ErrorApi } from '../services/clienteHttp'
import { formatoClp, formatearRut, normalizarTelefonoChile } from '../lib/formato'
import { COLORES_SUGERIDOS, COLOR_MARCA_POR_DEFECTO } from '../lib/paleta'
import { Aviso, Cargando, EstadoVacio, MensajeError, Modal } from '../components/Comunes'
import { IconoBasura, IconoIntercambiar } from '../components/Iconos'
import TelefonoChileInput from '../components/TelefonoChileInput'
import GestionUsuarios from '../components/GestionUsuarios'
import GestionSucursales from '../components/GestionSucursales'
import { Isotipo } from '../components/Marca'
import type {
  CicloSuscripcion,
  Optica,
  Plan,
  SolicitudActualizacionOptica,
  SolicitudOptica,
} from '../lib/tipos'

const formularioVacio: SolicitudOptica = {
  nombre: '',
  rutEmpresa: '',
  direccion: '',
  comuna: '',
  telefono: '',
  colorMarca: COLOR_MARCA_POR_DEFECTO,
  administradorNombre: '',
  administradorEmail: '',
  administradorPassword: '',
}

const OpticasPage = () => {
  const { esMaster, seleccionarOptica } = useSesion()
  const [opticas, setOpticas] = useState<Optica[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [formulario, setFormulario] = useState<SolicitudOptica>(formularioVacio)
  const [opticaEnEdicion, setOpticaEnEdicion] = useState<Optica | null>(null)
  const [opticaDeSucursales, setOpticaDeSucursales] = useState<Optica | null>(null)
  const [opticaAEliminar, setOpticaAEliminar] = useState<Optica | null>(null)
  const [eliminandoOptica, setEliminandoOptica] = useState(false)
  const [opticaActiva, setOpticaActiva] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [opticaDeUsuarios, setOpticaDeUsuarios] = useState<Optica | null>(null)
  const [subiendoLogo, setSubiendoLogo] = useState(false)
  const [errorLogo, setErrorLogo] = useState<string | null>(null)
  const entradaLogo = useRef<HTMLInputElement>(null)
  const [planes, setPlanes] = useState<Plan[]>([])
  const [opticaDePlan, setOpticaDePlan] = useState<Optica | null>(null)
  const [planElegido, setPlanElegido] = useState('PRO')
  const [cicloElegido, setCicloElegido] = useState<CicloSuscripcion>('MENSUAL')
  const [activando, setActivando] = useState(false)
  const [errorPlan, setErrorPlan] = useState<string | null>(null)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    listarOpticas()
      .then(setOpticas)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [])

  useEffect(() => {
    if (esMaster) cargar()
  }, [esMaster, cargar])

  useEffect(() => {
    if (!esMaster) return
    listarPlanes()
      .then(setPlanes)
      .catch(() => setPlanes([]))
  }, [esMaster])

  const abrirPlan = (optica: Optica) => {
    setOpticaDePlan(optica)
    setPlanElegido('PRO')
    setCicloElegido('MENSUAL')
    setErrorPlan(null)
  }

  const confirmarPlan = async () => {
    if (!opticaDePlan) return
    setActivando(true)
    setErrorPlan(null)
    try {
      const plan = planes.find((opcion) => opcion.codigo === planElegido)
      const suscripcion = await activarSuscripcion(
        opticaDePlan.id,
        planElegido,
        plan?.permanente ? undefined : cicloElegido,
      )
      setAviso(
        suscripcion.ciclo === 'PERMANENTE'
          ? `Suscripción de "${opticaDePlan.nombre}" activada: ${suscripcion.planNombre} permanente, sin vencimiento`
          : `Suscripción de "${opticaDePlan.nombre}" activada: ${suscripcion.planNombre} ` +
              `${suscripcion.ciclo.toLowerCase()} hasta ${suscripcion.fin}`,
      )
      setOpticaDePlan(null)
    } catch (ex) {
      setErrorPlan(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible activar la suscripción')
    } finally {
      setActivando(false)
    }
  }

  const abrirFormulario = () => {
    setOpticaEnEdicion(null)
    setFormulario(formularioVacio)
    setOpticaActiva(true)
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  const abrirEdicion = (optica: Optica) => {
    setOpticaEnEdicion(optica)
    setFormulario({
      nombre: optica.nombre,
      rutEmpresa: optica.rutEmpresaFormateado,
      direccion: optica.direccion,
      comuna: optica.comuna,
      telefono: optica.telefono ?? '',
      colorMarca: optica.colorMarca,
      administradorNombre: '',
      administradorEmail: '',
      administradorPassword: '',
    })
    setOpticaActiva(optica.activa)
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  const cerrarFormulario = () => {
    setModalAbierto(false)
    setOpticaEnEdicion(null)
    setErrorLogo(null)
  }

  const subirLogo = async (archivo: File) => {
    if (!opticaEnEdicion) return
    setSubiendoLogo(true)
    setErrorLogo(null)
    try {
      const actualizada = await subirLogoOptica(opticaEnEdicion.id, archivo)
      setOpticaEnEdicion(actualizada)
      setAviso(`Logo de "${actualizada.nombre}" actualizado correctamente`)
      cargar()
    } catch (ex) {
      setErrorLogo(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible subir el logo')
    } finally {
      setSubiendoLogo(false)
      if (entradaLogo.current) entradaLogo.current.value = ''
    }
  }

  const quitarLogo = async () => {
    if (!opticaEnEdicion) return
    setSubiendoLogo(true)
    setErrorLogo(null)
    try {
      const actualizada = await quitarLogoOptica(opticaEnEdicion.id)
      setOpticaEnEdicion(actualizada)
      setAviso(`Logo de "${actualizada.nombre}" eliminado`)
      cargar()
    } catch (ex) {
      setErrorLogo(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible quitar el logo')
    } finally {
      setSubiendoLogo(false)
    }
  }

  const actualizar = (campo: keyof SolicitudOptica, valor: string) =>
    setFormulario((actual) => ({ ...actual, [campo]: valor }))

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setGuardando(true)
    setErrorFormulario(null)
    try {
      const telefono = normalizarTelefonoChile(formulario.telefono ?? '') || undefined
      if (opticaEnEdicion) {
        const cuerpo: SolicitudActualizacionOptica = {
          nombre: formulario.nombre,
          rutEmpresa: formulario.rutEmpresa,
          direccion: formulario.direccion,
          comuna: formulario.comuna,
          telefono,
          colorMarca: formulario.colorMarca,
          activa: opticaActiva,
        }
        const actualizada = await actualizarOptica(opticaEnEdicion.id, cuerpo)
        setAviso(
          `Óptica "${actualizada.nombre}" actualizada correctamente` +
            (actualizada.activa ? '' : ' (quedó desactivada)'),
        )
      } else {
        const creada = await crearOptica({ ...formulario, telefono })
        setAviso(`Óptica "${creada.nombre}" creada correctamente`)
      }
      cerrarFormulario()
      cargar()
    } catch (ex) {
      setErrorFormulario(
        ex instanceof ErrorApi
          ? ex.mensaje
          : opticaEnEdicion
            ? 'No fue posible actualizar la óptica'
            : 'No fue posible crear la óptica',
      )
    } finally {
      setGuardando(false)
    }
  }

  const entrar = async (optica: Optica) => {
    try {
      await seleccionarOptica(optica.id)
      window.location.assign('/meson')
    } catch {
      setError(new Error('No fue posible ingresar a la óptica'))
    }
  }

  const eliminarOpticaConfirmada = async () => {
    if (!opticaAEliminar) return
    setEliminandoOptica(true)
    try {
      await eliminarOptica(opticaAEliminar.id)
      setOpticaAEliminar(null)
      cargar()
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex : new Error('No fue posible eliminar la óptica'))
      setOpticaAEliminar(null)
    } finally {
      setEliminandoOptica(false)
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
          <h1 className="titulo-pagina">Ópticas</h1>
          <p className="descripcion-pagina">
            Cree nuevas ópticas y entre a cualquiera para operar como su administrador.
          </p>
        </div>
        <button type="button" className="boton-primario" onClick={abrirFormulario}>
          Nueva óptica
        </button>
      </div>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {error != null && <MensajeError error={error} onReintentar={cargar} />}

      {cargando ? (
        <Cargando texto="Cargando ópticas…" />
      ) : opticas.length === 0 ? (
        <EstadoVacio
          titulo="Aún no hay ópticas registradas"
          descripcion="Cree la primera óptica para empezar a operar. Cada óptica tiene su propia casa matriz, usuarios y numeración de folios."
          accion={{ etiqueta: 'Crear la primera óptica', onClick: abrirFormulario }}
        />
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Óptica</th>
                <th>RUT</th>
                <th className="hidden xl:table-cell">Comuna</th>
                <th className="hidden xl:table-cell">Teléfono</th>
                <th>Plan</th>
                <th className="hidden lg:table-cell">Vence</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {opticas.map((optica) => (
                <tr key={optica.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full ring-1 ring-slate-300"
                        style={{ backgroundColor: optica.colorMarca }}
                        aria-hidden
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{optica.nombre}</p>
                        <p className="text-xs text-slate-500">
                          {optica.direccion}
                          <span className="xl:hidden"> · {optica.comuna}</span>
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">{optica.rutEmpresaFormateado}</td>
                  <td className="hidden xl:table-cell">{optica.comuna}</td>
                  <td className="hidden whitespace-nowrap xl:table-cell">{optica.telefono ?? '—'}</td>
                  <td className="whitespace-nowrap">
                    {optica.suscripcion ? (
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">
                          {optica.suscripcion.planNombre}
                        </p>
                        <p className="text-xs text-slate-500">
                          {optica.suscripcion.ciclo === 'ANUAL'
                            ? 'Anual'
                            : optica.suscripcion.ciclo === 'PERMANENTE'
                              ? 'Permanente'
                              : 'Mensual'}
                        </p>
                        <p
                          className={`text-xs lg:hidden ${
                            (optica.suscripcion.diasRestantes ?? 99) <= 5
                              ? 'font-semibold text-rose-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {optica.suscripcion.diasRestantes == null
                            ? 'Sin vencimiento'
                            : optica.suscripcion.diasRestantes === 0
                              ? 'Vence hoy'
                              : `${optica.suscripcion.diasRestantes} días`}
                        </p>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="hidden whitespace-nowrap lg:table-cell">
                    {optica.suscripcion ? (
                      <div className="min-w-0">
                        <p className="text-slate-900">
                          {optica.suscripcion.fin ?? 'Sin vencimiento'}
                        </p>
                        <p
                          className={`text-xs ${
                            (optica.suscripcion.diasRestantes ?? 99) <= 5
                              ? 'font-semibold text-rose-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {optica.suscripcion.diasRestantes == null
                            ? 'Permanente'
                            : optica.suscripcion.diasRestantes === 0
                              ? 'Vence hoy'
                              : `${optica.suscripcion.diasRestantes} días`}
                        </p>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td>
                    <span
                      className={`chip ${
                        optica.activa
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-rose-50 text-rose-700 ring-rose-200'
                      }`}
                    >
                      {optica.activa ? 'Activa' : 'Desactivada'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => abrirEdicion(optica)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => setOpticaDeUsuarios(optica)}
                      >
                        Usuarios
                      </button>
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => setOpticaDeSucursales(optica)}
                      >
                        Sucursales
                      </button>
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => abrirPlan(optica)}
                      >
                        Plan
                      </button>
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => void entrar(optica)}
                        disabled={!optica.activa}
                      >
                        Entrar
                      </button>
                      <button
                        type="button"
                        className="boton-mini-peligro"
                        onClick={() => setOpticaAEliminar(optica)}
                        title="Eliminar óptica y todos sus datos"
                      >
                        <IconoBasura className="h-3.5 w-3.5" />
                      </button>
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
        titulo={opticaEnEdicion ? 'Editar óptica' : 'Nueva óptica'}
        onCerrar={cerrarFormulario}
      >
        <form className="grid gap-3" onSubmit={guardar}>
          <div>
            <label className="etiqueta" htmlFor="nombre">
              Nombre de la óptica
            </label>
            <input
              id="nombre"
              className="campo"
              value={formulario.nombre}
              onChange={(evento) => actualizar('nombre', evento.target.value)}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="rutEmpresa">
                RUT empresa
              </label>
              <input
                id="rutEmpresa"
                className="campo"
                placeholder="76543210-3"
                value={formulario.rutEmpresa}
                onChange={(evento) => actualizar('rutEmpresa', formatearRut(evento.target.value))}
                required
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="telefono">
                Teléfono
              </label>
              <TelefonoChileInput
                id="telefono"
                value={formulario.telefono ?? ''}
                onChange={(valor) => actualizar('telefono', valor)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="direccion">
                Dirección
              </label>
              <input
                id="direccion"
                className="campo"
                value={formulario.direccion}
                onChange={(evento) => actualizar('direccion', evento.target.value)}
                required
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="comuna">
                Comuna
              </label>
              <input
                id="comuna"
                className="campo"
                value={formulario.comuna}
                onChange={(evento) => actualizar('comuna', evento.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="etiqueta" htmlFor="colorMarca">
              Color de la interfaz
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="colorMarca"
                type="color"
                className="h-9 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                value={formulario.colorMarca}
                onChange={(evento) => actualizar('colorMarca', evento.target.value.toUpperCase())}
                aria-label="Color de la interfaz"
              />
              <input
                className="campo w-28 font-mono uppercase"
                value={formulario.colorMarca}
                onChange={(evento) => actualizar('colorMarca', evento.target.value.toUpperCase())}
                maxLength={7}
                pattern="^#[0-9A-Fa-f]{6}$"
                aria-label="Código de color hexadecimal"
                required
              />
              <div className="flex flex-wrap gap-1.5">
                {COLORES_SUGERIDOS.map(({ nombre, valor }) => (
                  <button
                    key={valor}
                    type="button"
                    title={nombre}
                    aria-label={nombre}
                    aria-pressed={formulario.colorMarca.toUpperCase() === valor}
                    onClick={() => actualizar('colorMarca', valor)}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 transition ${
                      formulario.colorMarca.toUpperCase() === valor
                        ? 'ring-slate-900'
                        : 'ring-transparent hover:ring-slate-300'
                    }`}
                    style={{ backgroundColor: valor }}
                  />
                ))}
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Define el color de los botones, enlaces y menús de esta óptica.
            </p>
          </div>

          {opticaEnEdicion && (
            <div>
              <p className="etiqueta">Logo de la óptica</p>
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <Isotipo
                  tamano={48}
                  logoUrl={
                    opticaEnEdicion.tieneLogo
                      ? urlLogoOptica(opticaEnEdicion.id, opticaEnEdicion.logoHash)
                      : null
                  }
                  color={formulario.colorMarca}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800">
                    {opticaEnEdicion.tieneLogo ? 'Logo cargado' : 'Sin logo propio'}
                  </p>
                  <p className="text-xs text-slate-500">
                    PNG, JPG o SVG de hasta 512 KB. Si no hay logo se usa el isotipo de Enfoca.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={entradaLogo}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml"
                    className="hidden"
                    onChange={(evento) => {
                      const archivo = evento.target.files?.[0]
                      if (archivo) void subirLogo(archivo)
                    }}
                  />
                  <button
                    type="button"
                    className="boton-mini"
                    disabled={subiendoLogo}
                    onClick={() => entradaLogo.current?.click()}
                  >
                    {subiendoLogo ? (
                      'Subiendo…'
                    ) : opticaEnEdicion.tieneLogo ? (
                      <>
                        <IconoIntercambiar className="h-3.5 w-3.5" />
                        Cambiar
                      </>
                    ) : (
                      'Subir logo'
                    )}
                  </button>
                  {opticaEnEdicion.tieneLogo && (
                    <button
                      type="button"
                      className="boton-mini-peligro"
                      disabled={subiendoLogo}
                      onClick={() => void quitarLogo()}
                    >
                      <IconoBasura className="h-3.5 w-3.5" />
                      Quitar
                    </button>
                  )}
                </div>
              </div>
              {errorLogo && (
                <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                  {errorLogo}
                </p>
              )}
            </div>
          )}

          {!opticaEnEdicion && (
            <>
              <hr className="my-1 border-slate-200" />
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Administrador de la óptica
              </p>

              <div>
                <label className="etiqueta" htmlFor="administradorNombre">
                  Nombre
                </label>
                <input
                  id="administradorNombre"
                  className="campo"
                  value={formulario.administradorNombre}
                  onChange={(evento) => actualizar('administradorNombre', evento.target.value)}
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="etiqueta" htmlFor="administradorEmail">
                    Correo
                  </label>
                  <input
                    id="administradorEmail"
                    type="email"
                    className="campo"
                    autoComplete="off"
                    value={formulario.administradorEmail}
                    onChange={(evento) => actualizar('administradorEmail', evento.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="etiqueta" htmlFor="administradorPassword">
                    Contraseña
                  </label>
                  <input
                    id="administradorPassword"
                    type="password"
                    className="campo"
                    autoComplete="new-password"
                    minLength={8}
                    value={formulario.administradorPassword}
                    onChange={(evento) => actualizar('administradorPassword', evento.target.value)}
                    required
                  />
                </div>
              </div>
            </>
          )}

          {opticaEnEdicion && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={opticaActiva}
                onChange={(evento) => setOpticaActiva(evento.target.checked)}
              />
              Óptica activa (si se desactiva, sus usuarios no podrán iniciar sesión)
            </label>
          )}

          {errorFormulario && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorFormulario}
            </p>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={cerrarFormulario}
            >
              Cancelar
            </button>
            <button type="submit" className="boton-primario" disabled={guardando}>
              {guardando
                ? opticaEnEdicion
                  ? 'Guardando…'
                  : 'Creando…'
                : opticaEnEdicion
                  ? 'Guardar cambios'
                  : 'Crear óptica'}
            </button>
          </div>
        </form>
      </Modal>

      <GestionUsuarios
        abierto={opticaDeUsuarios !== null}
        optica={opticaDeUsuarios}
        onCerrar={() => setOpticaDeUsuarios(null)}
      />

      <Modal
        abierto={opticaDeSucursales !== null}
        titulo={`Sucursales de ${opticaDeSucursales?.nombre ?? ''}`}
        onCerrar={() => setOpticaDeSucursales(null)}
        ancho="amplio"
      >
        {opticaDeSucursales && <GestionSucursales opticaId={opticaDeSucursales.id} />}
      </Modal>

      <Modal
        abierto={opticaAEliminar !== null}
        titulo="Eliminar óptica"
        onCerrar={() => setOpticaAEliminar(null)}
      >
        <div className="grid gap-4">
          <p className="text-sm text-slate-700">
            ¿Eliminar <strong>{opticaAEliminar?.nombre}</strong> y todos sus datos?
          </p>
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            <p className="font-semibold">Esta acción no se puede deshacer.</p>
            <p className="mt-1">
              Se borran usuarios, clientes, productos, órdenes, citas, sucursales y
              suscripciones.
            </p>
          </div>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Si la óptica tiene atenciones clínicas o recetas, el sistema rechazará el
            borrado: la ley exige conservar la ficha clínica. En ese caso desactívela.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => setOpticaAEliminar(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="boton-peligro"
              disabled={eliminandoOptica}
              onClick={() => void eliminarOpticaConfirmada()}
            >
              {eliminandoOptica ? 'Eliminando…' : 'Eliminar definitivamente'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        abierto={opticaDePlan !== null}
        titulo={`Plan de ${opticaDePlan?.nombre ?? ''}`}
        onCerrar={() => setOpticaDePlan(null)}
      >
        <div className="grid gap-3">
          <p className="text-sm text-slate-600">
            Active o renueve el cobro de esta óptica. La suscripción anterior queda cerrada.
          </p>

          <div>
            <p className="etiqueta">Plan</p>
            <div className="grid gap-2">
              {planes.map((plan) => (
                <label
                  key={plan.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${
                    planElegido === plan.codigo
                      ? 'border-brand-400 bg-brand-50 ring-1 ring-brand-300'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="plan"
                    className="mt-1"
                    checked={planElegido === plan.codigo}
                    onChange={() => setPlanElegido(plan.codigo)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {plan.nombre}
                        {plan.permanente && (
                          <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700">
                            Permanente
                          </span>
                        )}
                      </span>
                      {plan.permanente ? (
                        <span className="text-sm font-bold text-slate-900">
                          {formatoClp(plan.precioPermanenteClp ?? 0)}
                          <span className="text-xs font-medium text-slate-500"> pago único</span>
                        </span>
                      ) : (
                        <span className="text-sm font-bold text-slate-900">
                          {formatoClp(plan.precioMensualClp)}
                          <span className="text-xs font-medium text-slate-500"> /mes</span>
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {plan.maxUsuarios == null
                        ? 'Usuarios ilimitados'
                        : `Hasta ${plan.maxUsuarios} usuarios`}
                      {' · '}
                      {plan.maxSucursales == null
                        ? 'Sucursales ilimitadas'
                        : `${plan.maxSucursales} ${plan.maxSucursales === 1 ? 'sucursal incluida' : 'sucursales incluidas'}`}
                      {plan.precioSucursalExtraClp != null &&
                        ` (+${formatoClp(plan.precioSucursalExtraClp)} por extra/mes)`}
                      {' · '}
                      {plan.permanente
                        ? 'Sin vencimiento'
                        : `${formatoClp(plan.precioAnualClp)} al año`}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          {planes.find((plan) => plan.codigo === planElegido)?.permanente ? (
            <Aviso tipo="info">
              Plan permanente: se cobra una sola vez y la suscripción queda activa sin
              vencimiento.
            </Aviso>
          ) : (
            <div>
              <p className="etiqueta">Ciclo de cobro</p>
              <div className="flex gap-2">
                {(['MENSUAL', 'ANUAL'] as const).map((ciclo) => (
                  <button
                    key={ciclo}
                    type="button"
                    onClick={() => setCicloElegido(ciclo)}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                      cicloElegido === ciclo
                        ? 'border-brand-500 bg-brand-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {ciclo === 'MENSUAL' ? 'Mensual' : 'Anual'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {errorPlan && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorPlan}
            </p>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => setOpticaDePlan(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="boton-primario"
              disabled={activando || planes.length === 0}
              onClick={() => void confirmarPlan()}
            >
              {activando ? 'Activando…' : 'Activar suscripción'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default OpticasPage
