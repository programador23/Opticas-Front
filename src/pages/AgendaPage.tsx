import { useCallback, useEffect, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import TelefonoChileInput from '../components/TelefonoChileInput'
import { enlaceWhatsapp, formatoFecha, hoyIso, normalizarTelefonoChile } from '../lib/formato'
import { mensajeWhatsappCita } from '../lib/mensajes'
import { useSesion } from '../lib/SesionContexto'
import type { Cita, EstadoCita } from '../lib/tipos'
import { ErrorApi, solicitar } from '../services/clienteHttp'

const ETIQUETAS_CITA: Record<EstadoCita, string> = {
  AGENDADA: 'Agendada',
  CONFIRMADA: 'Confirmada',
  ATENDIDA: 'Atendida',
  NO_ASISTIO: 'No asistió',
  CANCELADA: 'Cancelada',
}

const COLORES_CITA: Record<EstadoCita, string> = {
  AGENDADA: 'bg-sky-100 text-sky-800 ring-sky-200',
  CONFIRMADA: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  ATENDIDA: 'bg-slate-200 text-slate-700 ring-slate-300',
  NO_ASISTIO: 'bg-amber-100 text-amber-800 ring-amber-200',
  CANCELADA: 'bg-rose-100 text-rose-700 ring-rose-200',
}

interface FormularioCita {
  pacienteNombre: string
  pacienteRut: string
  pacienteTelefono: string
  profesionalNombre: string
  box: string
  fecha: string
  hora: string
  duracionMinutos: number
  notas: string
}

const nuevoFormulario = (fecha: string): FormularioCita => ({
  pacienteNombre: '',
  pacienteRut: '',
  pacienteTelefono: '',
  profesionalNombre: '',
  box: '',
  fecha,
  hora: '10:00',
  duracionMinutos: 30,
  notas: '',
})

const horaDe = (valor: string) => valor.slice(11, 16)

/** Suma minutos a un "YYYY-MM-DDTHH:mm:ss" sin pasar por UTC. */
const sumarMinutos = (inicio: string, minutos: number): string => {
  const [fecha, hora] = inicio.split('T')
  const [horas, mins] = hora.split(':').map(Number)
  const total = horas * 60 + mins + minutos
  const diaOffset = Math.floor(total / 1440)
  const horaFinal = String(Math.floor((total % 1440) / 60)).padStart(2, '0')
  const minutoFinal = String(total % 60).padStart(2, '0')
  const base = new Date(`${fecha}T00:00:00`)
  base.setDate(base.getDate() + diaOffset)
  const fechaFinal = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(
    base.getDate(),
  ).padStart(2, '0')}`
  return `${fechaFinal}T${horaFinal}:${minutoFinal}:00`
}

const AgendaPage = () => {
  const { sesion } = useSesion()
  const [fecha, setFecha] = useState(hoyIso())
  const [citas, setCitas] = useState<Cita[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [formulario, setFormulario] = useState<FormularioCita>(nuevoFormulario(hoyIso()))
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    solicitar<Cita[]>('/api/agenda', { fecha })
      .then(setCitas)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [fecha])

  useEffect(cargar, [cargar])

  const abrirNueva = () => {
    setFormulario(nuevoFormulario(fecha))
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  const guardar = async () => {
    setErrorFormulario(null)
    if (!formulario.pacienteNombre.trim() || !formulario.profesionalNombre.trim()) {
      setErrorFormulario('Complete el nombre del paciente y del profesional')
      return
    }
    const inicio = `${formulario.fecha}T${formulario.hora}:00`
    const fin = sumarMinutos(inicio, formulario.duracionMinutos)

    setGuardando(true)
    try {
      await solicitar<Cita>('/api/agenda', undefined, {
        metodo: 'POST',
        cuerpo: {
          pacienteNombre: formulario.pacienteNombre.trim(),
          pacienteRut: formulario.pacienteRut || undefined,
          pacienteTelefono: normalizarTelefonoChile(formulario.pacienteTelefono) || undefined,
          profesionalNombre: formulario.profesionalNombre.trim(),
          box: formulario.box || undefined,
          inicio,
          fin,
          notas: formulario.notas || undefined,
        },
      })
      setAviso('Cita agendada.')
      setModalAbierto(false)
      cargar()
    } catch (ex) {
      setErrorFormulario(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible agendar la cita')
    } finally {
      setGuardando(false)
    }
  }

  const cambiarEstado = async (cita: Cita, estado: EstadoCita) => {
    setError(null)
    try {
      await solicitar<Cita>(`/api/agenda/${cita.id}/estado`, undefined, {
        metodo: 'PATCH',
        cuerpo: { estado },
      })
      setAviso(`Cita de ${cita.pacienteNombre}: ${ETIQUETAS_CITA[estado]}`)
      cargar()
    } catch (ex) {
      setError(ex)
    }
  }

  return (
    <div className="grid gap-5">
      <header className="encabezado-pagina">
        <div className="min-w-0">
          <h1 className="titulo-pagina">Agenda del tecnólogo médico</h1>
          <p className="descripcion-pagina">
            Fase 2 · Reserva de horas por profesional y box con recordatorio por WhatsApp.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="etiqueta" htmlFor="fecha-agenda">
              Día
            </label>
            <input
              id="fecha-agenda"
              type="date"
              className="campo"
              value={fecha}
              onChange={(evento) => setFecha(evento.target.value)}
            />
          </div>
          <button type="button" className="boton-primario" onClick={abrirNueva}>
            + Nueva cita
          </button>
        </div>
      </header>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {error != null && <MensajeError error={error} onReintentar={cargar} />}
      {cargando && <Cargando texto="Cargando agenda…" />}
      {!cargando && citas.length === 0 && (
        <MensajeVacio>No hay citas agendadas para {formatoFecha(fecha)}.</MensajeVacio>
      )}

      {!cargando && citas.length > 0 && (
        <div className="grid gap-3">
          {citas.map((cita) => {
            const mensaje = mensajeWhatsappCita(cita, sesion?.opticaNombre ?? '')
            const wa = mensaje ? enlaceWhatsapp(cita.pacienteTelefono, mensaje) : null
            const etiquetaWa =
              cita.estado === 'ATENDIDA'
                ? 'Ofrecer lentes'
                : cita.estado === 'NO_ASISTIO'
                  ? 'Reagendar'
                  : 'WhatsApp'
            return (
              <article key={cita.id} className="tarjeta flex flex-wrap items-center gap-3 p-4">
                <div className="w-20 shrink-0">
                  <p className="text-lg font-bold text-slate-900">{horaDe(cita.inicio)}</p>
                  <p className="text-xs text-slate-500">{horaDe(cita.fin)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">{cita.pacienteNombre}</p>
                  <p className="text-xs text-slate-500">
                    {cita.profesionalNombre}
                    {cita.box ? ` · ${cita.box}` : ''}
                    {cita.pacienteTelefono ? ` · ${cita.pacienteTelefono}` : ''}
                  </p>
                  {cita.notas && <p className="mt-1 text-xs text-slate-400">{cita.notas}</p>}
                </div>
                <span className={`chip ${COLORES_CITA[cita.estado]}`}>{ETIQUETAS_CITA[cita.estado]}</span>
                <div className="flex flex-wrap gap-1">
                  {cita.estado === 'AGENDADA' && (
                    <button
                      type="button"
                      className="rounded-md bg-marca-600 px-2 py-1 text-xs font-semibold text-white hover:bg-marca-700"
                      onClick={() => void cambiarEstado(cita, 'CONFIRMADA')}
                    >
                      Confirmar
                    </button>
                  )}
                  {cita.estado !== 'ATENDIDA' && cita.estado !== 'CANCELADA' && (
                    <button
                      type="button"
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      onClick={() => void cambiarEstado(cita, 'ATENDIDA')}
                    >
                      Atendida
                    </button>
                  )}
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                        cita.estado === 'ATENDIDA'
                          ? 'border-marca-300 bg-marca-50 text-marca-700 hover:bg-marca-100'
                          : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {etiquetaWa}
                    </a>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modal abierto={modalAbierto} titulo="Nueva cita" onCerrar={() => setModalAbierto(false)}>
        <div className="grid gap-3">
          {errorFormulario && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorFormulario}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="etiqueta">Paciente</label>
              <input
                className="campo"
                value={formulario.pacienteNombre}
                onChange={(evento) => setFormulario({ ...formulario, pacienteNombre: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta">RUT</label>
              <input
                className="campo"
                value={formulario.pacienteRut}
                onChange={(evento) => setFormulario({ ...formulario, pacienteRut: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="telefono-paciente">Teléfono</label>
              <TelefonoChileInput
                id="telefono-paciente"
                value={formulario.pacienteTelefono}
                onChange={(valor) =>
                  setFormulario({ ...formulario, pacienteTelefono: valor })
                }
              />
            </div>
            <div>
              <label className="etiqueta">Profesional</label>
              <input
                className="campo"
                value={formulario.profesionalNombre}
                onChange={(evento) =>
                  setFormulario({ ...formulario, profesionalNombre: evento.target.value })
                }
              />
            </div>
            <div>
              <label className="etiqueta">Box</label>
              <input
                className="campo"
                value={formulario.box}
                onChange={(evento) => setFormulario({ ...formulario, box: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta">Fecha</label>
              <input
                type="date"
                className="campo"
                value={formulario.fecha}
                onChange={(evento) => setFormulario({ ...formulario, fecha: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta">Hora</label>
              <input
                type="time"
                className="campo"
                value={formulario.hora}
                onChange={(evento) => setFormulario({ ...formulario, hora: evento.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="etiqueta">Duración (minutos)</label>
              <select
                className="campo"
                value={formulario.duracionMinutos}
                onChange={(evento) =>
                  setFormulario({ ...formulario, duracionMinutos: Number(evento.target.value) })
                }
              >
                {[15, 30, 45, 60].map((minutos) => (
                  <option key={minutos} value={minutos}>
                    {minutos} minutos
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="etiqueta">Notas</label>
            <textarea
              className="campo min-h-[80px]"
              value={formulario.notas}
              onChange={(evento) => setFormulario({ ...formulario, notas: evento.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="boton-secundario" onClick={() => setModalAbierto(false)}>
              Cancelar
            </button>
            <button type="button" className="boton-primario" disabled={guardando} onClick={guardar}>
              {guardando ? 'Guardando…' : 'Agendar cita'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default AgendaPage
