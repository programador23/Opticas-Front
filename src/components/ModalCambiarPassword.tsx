import { useState } from 'react'
import { MensajeError, Modal } from './Comunes'
import { cambiarPasswordPropia } from '../services/apiClientes'

/**
 * Cambio de contrasena del propio usuario. Es la unica via para el master,
 * que no pertenece a ninguna optica y no aparece en la gestion de usuarios.
 */
const ModalCambiarPassword = ({
  abierto,
  onCerrar,
}: {
  abierto: boolean
  onCerrar: () => void
}) => {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [guardando, setGuardando] = useState(false)
  const [listo, setListo] = useState(false)

  const cerrar = () => {
    setActual('')
    setNueva('')
    setRepetir('')
    setError(null)
    setListo(false)
    onCerrar()
  }

  const puedeGuardar =
    actual.length > 0 && nueva.length >= 8 && nueva === repetir && !guardando

  const guardar = async () => {
    if (!puedeGuardar) return
    setGuardando(true)
    setError(null)
    try {
      await cambiarPasswordPropia(actual, nueva)
      setListo(true)
      setActual('')
      setNueva('')
      setRepetir('')
    } catch (ex) {
      setError(ex)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal abierto={abierto} titulo="Cambiar contraseña" onCerrar={cerrar}>
      {listo ? (
        <div className="grid gap-4">
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Tu contraseña se actualizó. Úsala la próxima vez que ingreses.
          </p>
          <div className="flex justify-end">
            <button type="button" className="boton-primario" onClick={cerrar}>
              Listo
            </button>
          </div>
        </div>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={(evento) => {
            evento.preventDefault()
            void guardar()
          }}
        >
          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-slate-700">Contraseña actual</span>
            <input
              type="password"
              className="campo"
              value={actual}
              onChange={(evento) => setActual(evento.target.value)}
              autoComplete="current-password"
              autoFocus
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-slate-700">Contraseña nueva</span>
            <input
              type="password"
              className="campo"
              value={nueva}
              onChange={(evento) => setNueva(evento.target.value)}
              autoComplete="new-password"
            />
            <span className="text-xs text-slate-500">Mínimo 8 caracteres.</span>
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-slate-700">Repetir contraseña nueva</span>
            <input
              type="password"
              className="campo"
              value={repetir}
              onChange={(evento) => setRepetir(evento.target.value)}
              autoComplete="new-password"
            />
            {repetir.length > 0 && repetir !== nueva && (
              <span className="text-xs text-rose-600">Las contraseñas no coinciden.</span>
            )}
          </label>

          {error != null && <MensajeError error={error} />}

          <div className="flex justify-end gap-2">
            <button type="button" className="boton-secundario" onClick={cerrar}>
              Cancelar
            </button>
            <button type="submit" className="boton-primario" disabled={!puedeGuardar}>
              {guardando ? 'Guardando…' : 'Cambiar contraseña'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export default ModalCambiarPassword
