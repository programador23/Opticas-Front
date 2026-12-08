import { useCallback, useEffect, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from './Comunes'
import { IconoLlave } from './Iconos'
import {
  actualizarUsuario,
  cambiarPasswordUsuario,
  crearUsuario,
  eliminarUsuario,
  limiteUsuarios,
  listarUsuarios,
} from '../services/apiClientes'
import type { LimiteUsuarios } from '../services/apiClientes'
import { ErrorApi } from '../services/clienteHttp'
import { listarProfesionales } from '../services/apiAgenda'
import { listarSucursales } from '../services/apiSucursales'
import type { Profesional } from '../services/apiAgenda'
import type { Optica, Rol, RolAsignable, Sucursal, Usuario } from '../lib/tipos'

interface Props {
  abierto: boolean
  optica: Optica | null
  onCerrar: () => void
}

interface FormularioUsuario {
  nombre: string
  email: string
  password: string
  rol: RolAsignable
  profesionalId: number | null
  atiende: boolean
  sucursalId: number | null
  activo: boolean
}

const formularioVacio: FormularioUsuario = {
  nombre: '',
  email: '',
  password: '',
  rol: 'VENDEDOR',
  profesionalId: null,
  atiende: false,
  sucursalId: null,
  activo: true,
}

const etiquetaRol = (rol: Rol) =>
  rol === 'MASTER'
    ? 'Administrador master'
    : rol === 'ADMIN_OPTICA'
      ? 'Administrador'
      : rol === 'TECNOLOGO'
        ? 'Tecnólogo'
        : 'Vendedor'

const GestionUsuarios = ({ abierto, optica, onCerrar }: Props) => {
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [sucursales, setSucursales] = useState<Sucursal[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [formulario, setFormulario] = useState<FormularioUsuario | null>(null)
  const [usuarioEnEdicion, setUsuarioEnEdicion] = useState<Usuario | null>(null)
  const [cambiandoPassword, setCambiandoPassword] = useState<Usuario | null>(null)
  const [passwordNueva, setPasswordNueva] = useState('')
  const [eliminando, setEliminando] = useState<Usuario | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [limite, setLimite] = useState<LimiteUsuarios | null>(null)

  const cargar = useCallback(() => {
    if (!optica) return
    setCargando(true)
    setError(null)
    Promise.all([listarUsuarios(optica.id), limiteUsuarios(optica.id)])
      .then(([lista, cupo]) => {
        setUsuarios(lista)
        setLimite(cupo)
      })
      .catch(setError)
      .finally(() => setCargando(false))
  }, [optica])

  useEffect(() => {
    if (abierto && optica) cargar()
  }, [abierto, optica, cargar])

  useEffect(() => {
    if (!abierto || !optica) return
    // Sin opticaId explicito: el backend usa la optica del token. Pasar el id
    // exige rol MASTER y rompe la gestion del administrador.
    listarProfesionales()
      .then((lista) => setProfesionales(lista.filter((profesional) => profesional.activo)))
      .catch(() => setProfesionales([]))
  }, [abierto, optica])

  useEffect(() => {
    if (!abierto || !optica) return
    listarSucursales(optica.id, true)
      .then(setSucursales)
      .catch(() => setSucursales([]))
  }, [abierto, optica])

  const cerrar = () => {
    setFormulario(null)
    setUsuarioEnEdicion(null)
    setCambiandoPassword(null)
    setPasswordNueva('')
    setEliminando(null)
    setErrorFormulario(null)
    setAviso(null)
    onCerrar()
  }

  const abrirAlta = () => {
    setUsuarioEnEdicion(null)
    setFormulario(formularioVacio)
    setErrorFormulario(null)
    setAviso(null)
  }

  const abrirEdicion = (usuario: Usuario) => {
    setUsuarioEnEdicion(usuario)
    setFormulario({
      nombre: usuario.nombre,
      email: usuario.email,
      password: '',
      rol:
        usuario.rol === 'ADMIN_OPTICA'
          ? 'ADMIN_OPTICA'
          : usuario.rol === 'TECNOLOGO'
            ? 'TECNOLOGO'
            : 'VENDEDOR',
      profesionalId: usuario.profesionalId,
      atiende: usuario.profesionalId != null,
      sucursalId: usuario.sucursalId,
      activo: usuario.activo,
    })
    setErrorFormulario(null)
    setAviso(null)
  }

  const actualizar = (campo: keyof FormularioUsuario, valor: string | boolean | number | null) =>
    setFormulario((actual) => (actual ? { ...actual, [campo]: valor } : actual))

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    if (!formulario || !optica) return
    setGuardando(true)
    setErrorFormulario(null)
    try {
      if (usuarioEnEdicion) {
        const actualizado = await actualizarUsuario(optica.id, usuarioEnEdicion.id, {
          nombre: formulario.nombre,
          email: formulario.email,
          rol: formulario.rol,
          profesionalId: formulario.atiende ? formulario.profesionalId : null,
          atiende: formulario.atiende,
          sucursalId: formulario.sucursalId,
          activo: formulario.activo,
        })
        setAviso(`Usuario "${actualizado.nombre}" actualizado correctamente`)
      } else {
        const creado = await crearUsuario(optica.id, {
          nombre: formulario.nombre,
          email: formulario.email,
          password: formulario.password,
          rol: formulario.rol,
          profesionalId: formulario.atiende ? formulario.profesionalId : null,
          atiende: formulario.atiende,
          sucursalId: formulario.sucursalId,
        })
        setAviso(`Usuario "${creado.nombre}" creado correctamente`)
      }
      setFormulario(null)
      setUsuarioEnEdicion(null)
      cargar()
    } catch (ex) {
      setErrorFormulario(
        ex instanceof ErrorApi
          ? ex.mensaje
          : usuarioEnEdicion
            ? 'No fue posible actualizar el usuario'
            : 'No fue posible crear el usuario',
      )
    } finally {
      setGuardando(false)
    }
  }

  const guardarPassword = async (evento: React.FormEvent) => {
    evento.preventDefault()
    if (!cambiandoPassword || !optica) return
    setGuardando(true)
    setErrorFormulario(null)
    try {
      await cambiarPasswordUsuario(optica.id, cambiandoPassword.id, passwordNueva)
      setAviso(`Contraseña de "${cambiandoPassword.nombre}" actualizada correctamente`)
      setCambiandoPassword(null)
      setPasswordNueva('')
    } catch (ex) {
      setErrorFormulario(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible cambiar la contraseña',
      )
    } finally {
      setGuardando(false)
    }
  }

  const confirmarEliminacion = async () => {
    if (!eliminando || !optica) return
    setGuardando(true)
    setErrorFormulario(null)
    try {
      await eliminarUsuario(optica.id, eliminando.id)
      setAviso(`Usuario "${eliminando.nombre}" eliminado correctamente`)
      setEliminando(null)
      cargar()
    } catch (ex) {
      setErrorFormulario(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible eliminar el usuario',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      abierto={abierto}
      titulo={optica ? `Usuarios · ${optica.nombre}` : 'Usuarios'}
      onCerrar={cerrar}
    >
      {!formulario && !cambiandoPassword && !eliminando && (
        <div className="grid gap-3">
          <p className="text-sm text-slate-600">
            Administre los usuarios que pueden ingresar a esta óptica.
          </p>

          {limite && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
                limite.puedeAgregar
                  ? 'border-slate-200 bg-slate-50 text-slate-700'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              <span>
                <strong>{limite.usados}</strong>
                {limite.maximo == null ? ' usuarios · sin límite' : ` de ${limite.maximo} usuarios`}
              </span>
              {!limite.puedeAgregar && (
                <span className="text-xs font-semibold">
                  Alcanzó el límite de su plan
                </span>
              )}
            </div>
          )}

          {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
          {error != null && <MensajeError error={error} onReintentar={cargar} />}

          {cargando ? (
            <Cargando texto="Cargando usuarios…" />
          ) : usuarios.length === 0 ? (
            <MensajeVacio>No hay usuarios registrados en esta óptica.</MensajeVacio>
          ) : (
            <div className="grid gap-2">
              {usuarios.map((usuario) => (
                <div
                  key={usuario.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{usuario.nombre}</p>
                    <p className="text-xs text-slate-500">
                      {usuario.email} · {etiquetaRol(usuario.rol)}
                      {usuario.profesionalNombre ? ` · Atiende como ${usuario.profesionalNombre}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`chip ${
                        usuario.activo
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-slate-100 text-slate-600 ring-slate-200'
                      }`}
                    >
                      {usuario.activo ? 'Activo' : 'Inactivo'}
                    </span>
                    <button
                      type="button"
                      className="boton-mini"
                      onClick={() => abrirEdicion(usuario)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="boton-mini"
                      onClick={() => {
                        setCambiandoPassword(usuario)
                        setPasswordNueva('')
                        setErrorFormulario(null)
                        setAviso(null)
                      }}
                    >
                      Contraseña
                    </button>
                    {!usuario.administradorOriginal && (
                      <button
                        type="button"
                        className="boton-mini-peligro"
                        onClick={() => {
                          setEliminando(usuario)
                          setErrorFormulario(null)
                          setAviso(null)
                        }}
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            className="boton-primario"
            onClick={abrirAlta}
            disabled={limite != null && !limite.puedeAgregar}
            title={
              limite != null && !limite.puedeAgregar
                ? 'Alcanzó el límite de usuarios de su plan'
                : undefined
            }
          >
            + Agregar usuario
          </button>
        </div>
      )}

      {formulario && (
        <form className="grid gap-3" onSubmit={guardar}>
          <div>
            <label className="etiqueta" htmlFor="usuario-nombre">
              Nombre
            </label>
            <input
              id="usuario-nombre"
              className="campo"
              maxLength={120}
              value={formulario.nombre}
              onChange={(evento) => actualizar('nombre', evento.target.value)}
              required
            />
          </div>

          <div>
            <label className="etiqueta" htmlFor="usuario-email">
              Correo
            </label>
            <input
              id="usuario-email"
              type="email"
              className="campo"
              autoComplete="off"
              maxLength={150}
              value={formulario.email}
              onChange={(evento) => actualizar('email', evento.target.value)}
              required
            />
          </div>

          {!usuarioEnEdicion && (
            <div>
              <label className="etiqueta" htmlFor="usuario-password">
                Contraseña
              </label>
              <input
                id="usuario-password"
                type="password"
                className="campo"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={formulario.password}
                onChange={(evento) => actualizar('password', evento.target.value)}
                required
              />
            </div>
          )}

          <div>
            <label className="etiqueta" htmlFor="usuario-rol">
              Rol
            </label>
            <select
              id="usuario-rol"
              className="campo"
              value={formulario.rol}
              onChange={(evento) => {
                const rol = evento.target.value as RolAsignable
                actualizar('rol', rol)
                // El tecnologo siempre atiende; los demas roles parten sin atender.
                actualizar('atiende', rol === 'TECNOLOGO')
                if (rol === 'VENDEDOR') actualizar('profesionalId', null)
              }}
            >
              <option value="VENDEDOR">Vendedor</option>
              <option value="ADMIN_OPTICA">Administrador</option>
              <option value="TECNOLOGO">Tecnólogo</option>
            </select>
          </div>

          {(formulario.rol === 'TECNOLOGO' || formulario.rol === 'ADMIN_OPTICA') && (
            <div className="grid gap-2 rounded-lg border border-slate-200 p-3">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={formulario.atiende}
                  disabled={formulario.rol === 'TECNOLOGO'}
                  onChange={(evento) => {
                    actualizar('atiende', evento.target.checked)
                    if (!evento.target.checked) actualizar('profesionalId', null)
                  }}
                />
                También atiende pacientes
              </label>
              <p className="text-xs text-slate-500">
                {formulario.rol === 'TECNOLOGO'
                  ? 'El tecnólogo siempre atiende: firma sus fichas y recetas.'
                  : 'Actívelo si la óptica la atiende una sola persona. Firmará sus propias fichas y recetas.'}
              </p>

              {formulario.atiende && (
                <div>
                  <label className="etiqueta" htmlFor="usuario-profesional">
                    Tecnólogo de agenda
                  </label>
                  <select
                    id="usuario-profesional"
                    className="campo"
                    value={formulario.profesionalId ?? ''}
                    onChange={(evento) =>
                      actualizar(
                        'profesionalId',
                        evento.target.value === '' ? null : Number(evento.target.value),
                      )
                    }
                  >
                    <option value="">Crear uno nuevo con su nombre</option>
                    {profesionales
                      .filter(
                        (profesional) =>
                          profesional.usuarioId == null ||
                          profesional.usuarioId === usuarioEnEdicion?.id,
                      )
                      .map((profesional) => (
                        <option key={profesional.id} value={profesional.id}>
                          {profesional.nombre}
                        </option>
                      ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">
                    Si deja &quot;Crear uno nuevo&quot;, se crea un tecnólogo con el nombre del
                    usuario y sin horario. Configúrelo en Tecnólogos y horarios.
                  </p>
                </div>
              )}
            </div>
          )}

          {sucursales.length > 1 && (
            <div>
              <label className="etiqueta" htmlFor="usuario-sucursal">
                Sucursal
              </label>
              <select
                id="usuario-sucursal"
                className="campo"
                value={formulario.sucursalId ?? ''}
                onChange={(evento) =>
                  actualizar(
                    'sucursalId',
                    evento.target.value === '' ? null : Number(evento.target.value),
                  )
                }
              >
                <option value="">Casa matriz</option>
                {sucursales.map((sucursal) => (
                  <option key={sucursal.id} value={sucursal.id}>
                    {sucursal.nombre}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                El vendedor y el tecnólogo operan siempre en esta sucursal. El
                administrador puede cambiarla desde el selector de la barra lateral.
              </p>
            </div>
          )}

          {usuarioEnEdicion && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={formulario.activo}
                onChange={(evento) => actualizar('activo', evento.target.checked)}
              />              Usuario activo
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
              onClick={() => {
                setFormulario(null)
                setUsuarioEnEdicion(null)
                setErrorFormulario(null)
              }}
            >
              Cancelar
            </button>
            <button type="submit" className="boton-primario" disabled={guardando}>
              {guardando
                ? usuarioEnEdicion
                  ? 'Guardando…'
                  : 'Creando…'
                : usuarioEnEdicion
                  ? 'Guardar cambios'
                  : 'Crear usuario'}
            </button>
          </div>
        </form>
      )}

      {cambiandoPassword && (
        <form className="grid gap-3" onSubmit={guardarPassword}>
          <p className="text-sm text-slate-600">
            Nueva contraseña para <span className="font-semibold">{cambiandoPassword.nombre}</span>.
          </p>
          <div>
            <label className="etiqueta" htmlFor="usuario-password-nueva">
              Contraseña
            </label>
            <input
              id="usuario-password-nueva"
              type="password"
              className="campo"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={passwordNueva}
              onChange={(evento) => setPasswordNueva(evento.target.value)}
              required
            />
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
              onClick={() => {
                setCambiandoPassword(null)
                setPasswordNueva('')
                setErrorFormulario(null)
              }}
            >
              Cancelar
            </button>
            <button type="submit" className="boton-primario" disabled={guardando}>
              {guardando ? (
                'Guardando…'
              ) : (
                <>
                  <IconoLlave className="h-4 w-4" />
                  Cambiar contraseña
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {eliminando && (
        <div className="grid gap-3">
          <p className="text-sm text-slate-700">
            ¿Eliminar a <span className="font-semibold">{eliminando.nombre}</span> (
            {eliminando.email})? Esta acción no se puede deshacer.
          </p>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            No es posible eliminar usuarios con registros históricos (recetas, órdenes o pagos)
            ni al último administrador activo de la óptica. En esos casos desactívelo desde
            &quot;Editar&quot;.
          </p>

          {errorFormulario && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorFormulario}
            </p>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => {
                setEliminando(null)
                setErrorFormulario(null)
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="boton-peligro"
              disabled={guardando}
              onClick={() => void confirmarEliminacion()}
            >
              {guardando ? 'Eliminando…' : 'Eliminar usuario'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default GestionUsuarios
