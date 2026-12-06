import { useCallback, useEffect, useState } from 'react'
import { BotonCargando, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import { IconoMas } from '../components/Iconos'
import { ErrorApi } from '../services/clienteHttp'
import {
  actualizarSucursal,
  cambiarEstadoSucursal,
  crearSucursal,
  eliminarSucursal,
  listarSucursales,
} from '../services/apiSucursales'
import type { SolicitudSucursal, Sucursal } from '../lib/tipos'

const FORMULARIO_VACIO: SolicitudSucursal = {
  nombre: '',
  direccion: '',
  comuna: '',
  telefono: '',
}

/**
 * Gestion de sucursales de una optica. La casa matriz no se puede eliminar ni
 * desactivar: es la que hereda los datos historicos.
 */
const GestionSucursales = ({ opticaId }: { opticaId: number }) => {
  const [sucursales, setSucursales] = useState<Sucursal[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)

  const [modalAbierto, setModalAbierto] = useState(false)
  const [editando, setEditando] = useState<Sucursal | null>(null)
  const [formulario, setFormulario] = useState<SolicitudSucursal>(FORMULARIO_VACIO)
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<unknown>(null)

  const [confirmarEliminar, setConfirmarEliminar] = useState<Sucursal | null>(null)
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    listarSucursales(opticaId)
      .then(setSucursales)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [opticaId])

  useEffect(() => {
    cargar()
  }, [cargar])

  const abrirNueva = () => {
    setEditando(null)
    setFormulario(FORMULARIO_VACIO)
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  const abrirEditar = (sucursal: Sucursal) => {
    setEditando(sucursal)
    setFormulario({
      nombre: sucursal.nombre,
      direccion: sucursal.direccion,
      comuna: sucursal.comuna,
      telefono: sucursal.telefono ?? '',
    })
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  const guardar = async () => {
    setGuardando(true)
    setErrorFormulario(null)
    try {
      if (editando) {
        await actualizarSucursal(opticaId, editando.id, formulario)
      } else {
        await crearSucursal(opticaId, formulario)
      }
      setModalAbierto(false)
      cargar()
    } catch (ex) {
      setErrorFormulario(ex instanceof ErrorApi ? ex : new Error('No fue posible guardar la sucursal'))
    } finally {
      setGuardando(false)
    }
  }

  const alternarEstado = async (sucursal: Sucursal) => {
    try {
      await cambiarEstadoSucursal(opticaId, sucursal.id, !sucursal.activa)
      cargar()
    } catch (ex) {
      setError(ex)
    }
  }

  const eliminar = async () => {
    if (!confirmarEliminar) return
    setEliminando(true)
    try {
      await eliminarSucursal(opticaId, confirmarEliminar.id)
      setConfirmarEliminar(null)
      cargar()
    } catch (ex) {
      setError(ex)
      setConfirmarEliminar(null)
    } finally {
      setEliminando(false)
    }
  }

  const puedeGuardar =
    formulario.nombre.trim().length > 0 &&
    formulario.direccion.trim().length > 0 &&
    formulario.comuna.trim().length > 0 &&
    !guardando

  if (cargando) return <Cargando texto="Cargando sucursales…" />

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Sucursales</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Cada sucursal tiene su propio stock, su caja y su numeración de folios.
          </p>
        </div>
        <button type="button" className="boton-primario" onClick={abrirNueva}>
          <IconoMas className="h-4 w-4" />
          Nueva sucursal
        </button>
      </div>

      {error != null && <MensajeError error={error} onReintentar={cargar} />}

      {sucursales.length === 0 ? (
        <MensajeVacio>
          No hay sucursales registradas. Cree la primera para empezar a operar.
        </MensajeVacio>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Sucursal</th>
                <th>Dirección</th>
                <th>Comuna</th>
                <th>Teléfono</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sucursales.map((sucursal) => (
                <tr key={sucursal.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{sucursal.nombre}</span>
                      {sucursal.esMatriz && (
                        <span className="chip bg-brand-50 text-brand-700 ring-brand-200">
                          Casa matriz
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="text-slate-600">{sucursal.direccion}</td>
                  <td className="text-slate-600">{sucursal.comuna}</td>
                  <td className="text-slate-600">{sucursal.telefono ?? '—'}</td>
                  <td>
                    <span
                      className={`chip ${
                        sucursal.activa
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-slate-100 text-slate-600 ring-slate-200'
                      }`}
                    >
                      {sucursal.activa ? 'Activa' : 'Inactiva'}
                    </span>
                  </td>
                  <td>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => abrirEditar(sucursal)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="boton-mini"
                        onClick={() => void alternarEstado(sucursal)}
                        disabled={sucursal.esMatriz && sucursal.activa}
                        title={
                          sucursal.esMatriz && sucursal.activa
                            ? 'La casa matriz no se puede desactivar'
                            : undefined
                        }
                      >
                        {sucursal.activa ? 'Desactivar' : 'Activar'}
                      </button>
                      <button
                        type="button"
                        className="boton-mini-peligro"
                        onClick={() => setConfirmarEliminar(sucursal)}
                        disabled={sucursal.esMatriz}
                        title={
                          sucursal.esMatriz
                            ? 'La casa matriz no se puede eliminar'
                            : undefined
                        }
                      >
                        Eliminar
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
        titulo={editando ? 'Editar sucursal' : 'Nueva sucursal'}
        onCerrar={() => setModalAbierto(false)}
      >
        <form
          className="grid gap-4"
          onSubmit={(evento) => {
            evento.preventDefault()
            void guardar()
          }}
        >
          <label className="grid gap-1.5">
            <span className="etiqueta">Nombre</span>
            <input
              className="campo"
              value={formulario.nombre}
              onChange={(evento) =>
                setFormulario({ ...formulario, nombre: evento.target.value })
              }
              placeholder="Sucursal Providencia"
              autoFocus
              required
            />
          </label>

          <label className="grid gap-1.5">
            <span className="etiqueta">Dirección</span>
            <input
              className="campo"
              value={formulario.direccion}
              onChange={(evento) =>
                setFormulario({ ...formulario, direccion: evento.target.value })
              }
              placeholder="Av. Providencia 1234"
              required
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="etiqueta">Comuna</span>
              <input
                className="campo"
                value={formulario.comuna}
                onChange={(evento) =>
                  setFormulario({ ...formulario, comuna: evento.target.value })
                }
                placeholder="Providencia"
                required
              />
            </label>

            <label className="grid gap-1.5">
              <span className="etiqueta">Teléfono</span>
              <input
                className="campo"
                value={formulario.telefono ?? ''}
                onChange={(evento) =>
                  setFormulario({ ...formulario, telefono: evento.target.value })
                }
                placeholder="+56 9 1234 5678"
              />
            </label>
          </div>

          {errorFormulario != null && <MensajeError error={errorFormulario} />}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => setModalAbierto(false)}
            >
              Cancelar
            </button>
            <BotonCargando
              type="submit"
              cargando={guardando}
              texto={editando ? 'Guardar cambios' : 'Crear sucursal'}
              textoCargando="Guardando…"
              disabled={!puedeGuardar}
            />
          </div>
        </form>
      </Modal>

      <Modal
        abierto={confirmarEliminar != null}
        titulo="Eliminar sucursal"
        onCerrar={() => setConfirmarEliminar(null)}
      >
        <div className="grid gap-4">
          <p className="text-sm text-slate-600">
            ¿Eliminar <strong>{confirmarEliminar?.nombre}</strong>? Esta acción no se puede
            deshacer.
          </p>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Si la sucursal tiene ventas o stock, desactívela en lugar de eliminarla para
            conservar el historial.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => setConfirmarEliminar(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="boton-peligro"
              onClick={() => void eliminar()}
              disabled={eliminando}
            >
              {eliminando ? 'Eliminando…' : 'Eliminar'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default GestionSucursales
