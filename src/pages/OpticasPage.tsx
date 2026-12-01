import { useCallback, useEffect, useState } from 'react'
import { useSesion } from '../lib/SesionContexto'
import { crearOptica, listarOpticas } from '../services/apiClientes'
import { ErrorApi } from '../services/clienteHttp'
import { normalizarTelefonoChile } from '../lib/formato'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import TelefonoChileInput from '../components/TelefonoChileInput'
import type { Optica, SolicitudOptica } from '../lib/tipos'

const formularioVacio: SolicitudOptica = {
  nombre: '',
  rutEmpresa: '',
  direccion: '',
  comuna: '',
  telefono: '',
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
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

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

  const abrirFormulario = () => {
    setFormulario(formularioVacio)
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  const actualizar = (campo: keyof SolicitudOptica, valor: string) =>
    setFormulario((actual) => ({ ...actual, [campo]: valor }))

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setGuardando(true)
    setErrorFormulario(null)
    try {
      const creada = await crearOptica({
        ...formulario,
        telefono: normalizarTelefonoChile(formulario.telefono ?? '') || undefined,
      })
      setModalAbierto(false)
      setAviso(`Óptica "${creada.nombre}" creada correctamente`)
      cargar()
    } catch (ex) {
      setErrorFormulario(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible crear la óptica',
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
        <MensajeVacio>No hay ópticas registradas. Cree la primera.</MensajeVacio>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Óptica</th>
                <th>RUT</th>
                <th>Comuna</th>
                <th>Teléfono</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {opticas.map((optica) => (
                <tr key={optica.id}>
                  <td>
                    <p className="font-semibold text-slate-900">{optica.nombre}</p>
                    <p className="text-xs text-slate-500">{optica.direccion}</p>
                  </td>
                  <td className="whitespace-nowrap">{optica.rutEmpresaFormateado}</td>
                  <td>{optica.comuna}</td>
                  <td>{optica.telefono ?? '—'}</td>
                  <td>
                    <span
                      className={`chip ${
                        optica.activa
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-slate-100 text-slate-600 ring-slate-200'
                      }`}
                    >
                      {optica.activa ? 'Activa' : 'Inactiva'}
                    </span>
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="boton-secundario"
                      onClick={() => void entrar(optica)}
                      disabled={!optica.activa}
                    >
                      Entrar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        abierto={modalAbierto}
        titulo="Nueva óptica"
        onCerrar={() => setModalAbierto(false)}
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
                placeholder="76.543.210-3"
                value={formulario.rutEmpresa}
                onChange={(evento) => actualizar('rutEmpresa', evento.target.value)}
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

          {errorFormulario && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorFormulario}
            </p>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => setModalAbierto(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="boton-primario" disabled={guardando}>
              {guardando ? 'Creando…' : 'Crear óptica'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default OpticasPage
