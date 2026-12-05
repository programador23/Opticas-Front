import { useState } from 'react'
import { Aviso, MensajeError, Modal } from './Comunes'
import { IconoBasura } from './Iconos'
import {
  guardarProfesional,
  limpiarHorarioProfesional,
  type DatosProfesional,
  type Profesional,
} from '../services/apiAgenda'

const dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

interface Props {
  abierto: boolean
  profesionales: Profesional[]
  onCerrar: () => void
  onGuardado: () => void
  /** Cuando se indica, solo se muestra y edita ese profesional. */
  soloProfesionalId?: number | null
}

const nuevo = (): DatosProfesional => ({
  nombre: '',
  duracionMinutos: 30,
  activo: true,
  horarios: [],
})

const GestionProfesionales = ({ abierto, profesionales, onCerrar, onGuardado,
  soloProfesionalId }: Props) => {
  const [formulario, setFormulario] = useState<DatosProfesional | null>(null)
  const [id, setId] = useState<number | undefined>()
  const [error, setError] = useState<unknown>(null)
  const [guardando, setGuardando] = useState(false)
  const [eliminando, setEliminando] = useState<Profesional | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [mostrarSinHorario, setMostrarSinHorario] = useState(false)

  // El tecnologo solo ve su propio profesional; el admin ve todos.
  const propios = soloProfesionalId == null
    ? profesionales
    : profesionales.filter((profesional) => profesional.id === soloProfesionalId)
  // Un profesional sin bloques no tiene nada que configurar aqui: se oculta
  // para no dejar un recuadro vacio. El estado se deriva de los datos, asi
  // que sobrevive a recargas y a la recarga de la lista.
  const ocultos = propios.filter((profesional) => profesional.horarios.length === 0)
  const visibles = mostrarSinHorario
    ? propios
    : propios.filter((profesional) => profesional.horarios.length > 0)

  const erroresHorarios = dias.map((_, indice) => {
    const bloques = formulario?.horarios.filter((horario) => horario.diaSemana === indice + 1) ?? []
    if (bloques.length > 2) return 'Se permiten máximo 2 bloques por día.'
    const completos = bloques.filter((bloque) => bloque.inicio && bloque.fin)
    if (completos.some((bloque) => bloque.fin <= bloque.inicio)) return 'La hora de término debe ser posterior a la de inicio.'
    if (completos.some((bloque) => {
      const [inicioHora, inicioMinuto] = bloque.inicio.split(':').map(Number)
      const [finHora, finMinuto] = bloque.fin.split(':').map(Number)
      return (finHora * 60 + finMinuto) - (inicioHora * 60 + inicioMinuto) < (formulario?.duracionMinutos ?? 0)
    })) return 'Cada bloque debe ser al menos tan largo como la duración de la cita.'
    if (completos.length === 2 && completos[0].inicio < completos[1].fin && completos[1].inicio < completos[0].fin)
      return 'Los bloques de un mismo día no pueden superponerse.'
    return null
  })

  const editar = (profesional?: Profesional) => {
    setId(profesional?.id)
    setFormulario(profesional
      ? { nombre: profesional.nombre, duracionMinutos: profesional.duracionMinutos, activo: profesional.activo, horarios: profesional.horarios.map((horario) => ({ ...horario })) }
      : nuevo())
    setError(null)
  }

  const cerrar = () => {
    setFormulario(null)
    setError(null)
    onCerrar()
  }

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    if (!formulario) return
    if (erroresHorarios.some(Boolean)) return
    setError(null)
    setGuardando(true)
    try {
      await guardarProfesional(formulario, id)
      setFormulario(null)
      onGuardado()
    } catch (ex) {
      setError(ex)
    } finally {
      setGuardando(false)
    }
  }

  const confirmarEliminar = async () => {
    if (!eliminando) return
    setError(null)
    setGuardando(true)
    try {
      const resultado = await limpiarHorarioProfesional(eliminando.id)
      setEliminando(null)
      // eliminado=false significa que no se borro nada: se muestra como aviso.
      if (resultado.eliminado) {
        setAviso(resultado.mensaje)
      } else {
        setError(new Error(resultado.mensaje))
      }
      onGuardado()
    } catch (ex) {
      setError(ex)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal abierto={abierto} titulo="Profesionales y horarios" onCerrar={cerrar}>
      {!formulario ? (
        <div className="grid gap-3">
          <p className="text-sm text-slate-600">
            Configure la duración y los bloques semanales de cada profesional de esta óptica.
            Los profesionales se crean desde Ópticas → Usuarios: aquí solo se les asigna horario.
          </p>
          {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
          {error != null && <MensajeError error={error} />}
          {visibles.length === 0 && (
            <Aviso>
              {ocultos.length > 0
                ? 'Todos los profesionales están sin horario. Use el enlace de abajo para verlos.'
                : 'No hay profesionales registrados.'}
            </Aviso>
          )}
          {visibles.map((profesional) => (
            <div key={profesional.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
              <div>
                <p className="font-semibold">{profesional.nombre}</p>
                <p className="text-xs text-slate-500">
                  {profesional.duracionMinutos} min · {profesional.activo ? 'Activo' : 'Inactivo'}
                  {profesional.usuarioId == null ? ' · Sin acceso al sistema' : ''}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" className="boton-secundario" onClick={() => editar(profesional)}>Editar</button>
                {soloProfesionalId == null && (
                  <button
                    type="button"
                    className="boton-secundario text-rose-700"
                    onClick={() => {
                      setAviso(null)
                      setError(null)
                      setEliminando(profesional)
                    }}
                  >
                    <IconoBasura className="h-4 w-4" />
                    Eliminar
                  </button>
                )}
              </div>
            </div>
          ))}
          {ocultos.length > 0 && (
            <button
              type="button"
              className="justify-self-start text-xs font-semibold text-brand-700 hover:underline"
              onClick={() => setMostrarSinHorario((previo) => !previo)}
            >
              {mostrarSinHorario
                ? 'Ocultar los que no tienen horario'
                : `Mostrar ${ocultos.length} sin horario`}
            </button>
          )}
          {soloProfesionalId == null && (
            <button type="button" className="boton-primario" onClick={() => editar()}>+ Agregar profesional</button>
          )}
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={(evento) => void guardar(evento)}>
          <div>
            <label htmlFor="profesional-nombre" className="etiqueta">Nombre del profesional</label>
            <input id="profesional-nombre" className="campo" required maxLength={150} value={formulario.nombre}
              onChange={(evento) => setFormulario({ ...formulario, nombre: evento.target.value })} />
          </div>
          <div>
            <label htmlFor="profesional-duracion" className="etiqueta">Duración de la cita (minutos)</label>
            <input id="profesional-duracion" type="number" min={1} max={1440} required className="campo"
              value={formulario.duracionMinutos}
              onChange={(evento) => setFormulario({ ...formulario, duracionMinutos: Number(evento.target.value) })} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={formulario.activo}
              onChange={(evento) => setFormulario({ ...formulario, activo: evento.target.checked })} />
            Disponible para reservas
          </label>
          <fieldset className="grid gap-3">
            <legend className="mb-1 text-sm font-semibold">Horario semanal · máximo 2 bloques por día</legend>
            {dias.map((dia, indice) => (
              <div key={dia} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{dia}</span>
                  {formulario.horarios.filter((horario) => horario.diaSemana === indice + 1).length < 2 && (
                    <button type="button" className="boton-secundario" onClick={() => setFormulario({
                    ...formulario,
                    horarios: [...formulario.horarios, {
                      diaSemana: indice + 1,
                      inicio: formulario.horarios.some((horario) => horario.diaSemana === indice + 1) ? '' : '09:00',
                      fin: formulario.horarios.some((horario) => horario.diaSemana === indice + 1) ? '' : '18:00',
                    }],
                  })}>+ Bloque</button>
                  )}
                </div>
                {formulario.horarios.map((horario, posicion) => horario.diaSemana === indice + 1 && (
                  <div key={posicion} className="mt-2 flex items-end gap-2">
                    <label className="min-w-0 flex-1 text-xs text-slate-500">Desde
                      <input type="time" className="campo" required value={horario.inicio}
                        aria-invalid={!!erroresHorarios[indice]} aria-describedby={erroresHorarios[indice] ? `error-horario-${indice}` : undefined}
                        onChange={(evento) => setFormulario({
                          ...formulario,
                          horarios: formulario.horarios.map((item, i) => i === posicion ? { ...item, inicio: evento.target.value } : item),
                        })} />
                    </label>
                    <label className="min-w-0 flex-1 text-xs text-slate-500">Hasta
                      <input type="time" className="campo" required value={horario.fin}
                        aria-invalid={!!erroresHorarios[indice]} aria-describedby={erroresHorarios[indice] ? `error-horario-${indice}` : undefined}
                        onChange={(evento) => setFormulario({
                          ...formulario,
                          horarios: formulario.horarios.map((item, i) => i === posicion ? { ...item, fin: evento.target.value } : item),
                        })} />
                    </label>
                    <button type="button" className="boton-secundario" aria-label={`Eliminar bloque ${dia} ${horario.inicio}`}
                      onClick={() => setFormulario({ ...formulario, horarios: formulario.horarios.filter((_, i) => i !== posicion) })}>
                      <IconoBasura className="h-3.5 w-3.5" />
                      Quitar
                    </button>
                  </div>
                ))}
                {erroresHorarios[indice] && (
                  <p id={`error-horario-${indice}`} role="alert" className="mt-2 text-xs text-rose-700">
                    {erroresHorarios[indice]}
                  </p>
                )}
              </div>
            ))}
          </fieldset>
          {error != null && <MensajeError error={error} />}
          <div className="flex justify-end gap-2">
            <button type="button" className="boton-secundario" onClick={() => setFormulario(null)}>Volver</button>
            <button type="submit" className="boton-primario" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </form>
      )}

      <Modal
        abierto={eliminando !== null}
        titulo="Eliminar profesional"
        onCerrar={() => setEliminando(null)}
      >
        <div className="grid gap-4">
          <p className="text-sm text-slate-700">
            ¿Eliminar a <span className="font-semibold">{eliminando?.nombre}</span>?
          </p>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Se eliminará el profesional y sus {eliminando?.horarios.length ?? 0} bloques semanales.
            Si tiene fichas clínicas o un usuario asociado, se conserva y solo se le quita el
            horario: la ficha es evidencia legal y no puede quedar sin profesional.
          </p>
          {error != null && <MensajeError error={error} />}
          <div className="flex justify-end gap-2">
            <button type="button" className="boton-secundario" onClick={() => setEliminando(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="boton-peligro"
              disabled={guardando}
              onClick={() => void confirmarEliminar()}
            >
              <IconoBasura className="h-4 w-4" />
              {guardando ? 'Eliminando…' : 'Eliminar'}
            </button>
          </div>
        </div>
      </Modal>
    </Modal>
  )
}

export default GestionProfesionales
