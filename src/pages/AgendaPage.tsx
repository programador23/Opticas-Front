import { useCallback, useEffect, useMemo, useState } from 'react'
import { Aviso, Cargando, MensajeError, Modal } from '../components/Comunes'
import GestionProfesionales from '../components/GestionProfesionales'
import HorasDisponibles from '../components/HorasDisponibles'
import TelefonoChileInput from '../components/TelefonoChileInput'
import { enlaceWhatsapp, formatearRut, formatoFecha, hoyIso, normalizarTelefonoChile } from '../lib/formato'
import { mensajeWhatsappCita } from '../lib/mensajes'
import { useSesion } from '../lib/SesionContexto'
import type { Cita, EstadoCita } from '../lib/tipos'
import { ErrorApi, solicitar } from '../services/clienteHttp'
import { listarProfesionales, obtenerEnlaceAgenda, type Profesional } from '../services/apiAgenda'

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
  profesionalId: string
  box: string
  fecha: string
  hora: string
  notas: string
}

const nuevoFormulario = (fecha: string): FormularioCita => ({
  pacienteNombre: '',
  pacienteRut: '',
  pacienteTelefono: '',
  profesionalId: '',
  box: '',
  fecha,
  hora: '',
  notas: '',
})

const horaDe = (valor: string) => valor.slice(11, 16)

const claseEnlaceReserva = 'boton border border-brand-100 bg-brand-50 text-brand-700 hover:bg-brand-100 focus:ring-brand-500'
const contenidoEnlaceReserva = (
  <>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8" y="8" width="11" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h1" />
    </svg>
    Copiar y abrir reserva
  </>
)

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
  const puedeAdministrar = sesion?.rol === 'MASTER' || sesion?.rol === 'ADMIN_OPTICA'
  const esTecnologo = sesion?.rol === 'TECNOLOGO'
  const [fecha, setFecha] = useState(hoyIso())
  const [citas, setCitas] = useState<Cita[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [formulario, setFormulario] = useState<FormularioCita>(nuevoFormulario(hoyIso()))
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [cargandoProfesionales, setCargandoProfesionales] = useState(true)
  const [errorProfesionales, setErrorProfesionales] = useState<unknown>(null)
  const [gestionAbierta, setGestionAbierta] = useState(false)
  const [versionHoras, setVersionHoras] = useState(0)
  const [slug, setSlug] = useState<string | null>(null)
  const [errorEnlace, setErrorEnlace] = useState<unknown>(null)
  const enlaceReserva = slug ? `${window.location.origin}/agenda/${encodeURIComponent(slug)}` : null

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    solicitar<Cita[]>('/api/agenda', { fecha })
      .then(setCitas)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [fecha])

  useEffect(cargar, [cargar])

  const cargarProfesionales = useCallback(() => {
    setErrorProfesionales(null)
    setCargandoProfesionales(true)
    listarProfesionales()
      .then(setProfesionales)
      .catch(setErrorProfesionales)
      .finally(() => setCargandoProfesionales(false))
  }, [])

  useEffect(cargarProfesionales, [cargarProfesionales])

  const profesionalesActivos = useMemo(
    () => profesionales.filter((profesional) => profesional.activo),
    [profesionales],
  )
  // El tecnologo solo agenda para si mismo: su profesional sale del token.
  const propio = esTecnologo
    ? profesionalesActivos.find((profesional) => profesional.id === sesion?.profesionalId) ?? null
    : null
  const unicoProfesional = propio ?? (profesionalesActivos.length === 1 ? profesionalesActivos[0] : null)

  // Con un solo tecnologo en la optica el profesional queda determinado: se
  // fija automaticamente para no obligar a elegirlo en cada cita.
  useEffect(() => {
    if (!unicoProfesional) return
    setFormulario((actual) =>
      actual.profesionalId === String(unicoProfesional.id)
        ? actual
        : { ...actual, profesionalId: String(unicoProfesional.id), hora: '' },
    )
  }, [unicoProfesional])

  const cargarEnlace = useCallback(() => {
    setSlug(null)
    setErrorEnlace(null)
    obtenerEnlaceAgenda().then((resultado) => {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(resultado.slug)) {
        throw new Error('El enlace de reserva recibido no es válido.')
      }
      setSlug(resultado.slug)
    }).catch(setErrorEnlace)
  }, [])

  useEffect(cargarEnlace, [cargarEnlace])

  const copiarEnlace = async () => {
    if (!enlaceReserva) return
    setErrorEnlace(null)
    setAviso(null)
    try {
      await navigator.clipboard.writeText(enlaceReserva)
      setAviso('Enlace de reservas copiado.')
    } catch {
      setErrorEnlace(new Error('No fue posible copiar el enlace. Compruebe los permisos del portapapeles.'))
    }
  }

  const abrirNueva = () => {
    setFormulario({
      ...nuevoFormulario(fecha),
      profesionalId: unicoProfesional ? String(unicoProfesional.id) : '',
    })
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  const guardar = async () => {
    setErrorFormulario(null)
    const profesional = profesionales.find((item) => item.id === Number(formulario.profesionalId))
    if (!formulario.pacienteNombre.trim() || !profesional || !formulario.fecha || !formulario.hora) {
      setErrorFormulario('Complete el nombre del paciente y seleccione un tecnólogo y una hora disponible')
      return
    }
    const inicio = `${formulario.fecha}T${formulario.hora}:00`
    const fin = sumarMinutos(inicio, profesional.duracionMinutos)

    setGuardando(true)
    try {
      await solicitar<Cita>('/api/agenda', undefined, {
        metodo: 'POST',
        cuerpo: {
          pacienteNombre: formulario.pacienteNombre.trim(),
          pacienteRut: formulario.pacienteRut || undefined,
          pacienteTelefono: normalizarTelefonoChile(formulario.pacienteTelefono) || undefined,
          profesionalId: profesional.id,
          profesionalNombre: profesional.nombre,
          box: formulario.box || undefined,
          inicio,
          fin,
          notas: formulario.notas || undefined,
        },
      })
      setAviso('Cita agendada.')
      setModalAbierto(false)
      if (fecha === formulario.fecha) cargar()
      else setFecha(formulario.fecha)
    } catch (ex) {
      setErrorFormulario(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible agendar la cita')
      setFormulario((actual) => ({ ...actual, hora: '' }))
      setVersionHoras((actual) => actual + 1)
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
            Reserva de horas por tecnólogo y box con recordatorio por WhatsApp.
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
          {puedeAdministrar && (
            <button type="button" className="boton-secundario"
              disabled={cargandoProfesionales || errorProfesionales != null} onClick={() => setGestionAbierta(true)}>
              Tecnólogos y horarios
            </button>
          )}
          {esTecnologo && (
            <button type="button" className="boton-secundario"
              disabled={cargandoProfesionales || errorProfesionales != null} onClick={() => setGestionAbierta(true)}>
              Mi horario
            </button>
          )}
          <button type="button" className="boton-primario" onClick={abrirNueva}>
            + Nueva cita
          </button>
          {enlaceReserva ? (
            <a href={enlaceReserva} target="_blank" rel="noopener noreferrer" className={claseEnlaceReserva}
              aria-label="Copiar enlace de reserva y abrirlo en otra pestaña" onClick={() => void copiarEnlace()}>
              {contenidoEnlaceReserva}
            </a>
          ) : (
            <button type="button" className={claseEnlaceReserva} disabled>{contenidoEnlaceReserva}</button>
          )}
        </div>
      </header>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {error != null && <MensajeError error={error} onReintentar={cargar} />}
      {errorProfesionales != null && <MensajeError error={errorProfesionales} onReintentar={cargarProfesionales} />}
      {errorEnlace != null && <MensajeError error={errorEnlace} onReintentar={slug ? undefined : cargarEnlace} />}
      {cargando && <Cargando texto="Cargando agenda…" />}
      {!cargando && citas.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center">
          <p className="text-sm text-slate-500">
            No hay citas agendadas para {formatoFecha(fecha)}.
          </p>
          <button type="button" className="boton-secundario mt-3" onClick={abrirNueva}>
            + Agendar la primera cita
          </button>
        </div>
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
                      className="rounded-md bg-brand-600 px-2 py-1 text-xs font-semibold text-white hover:bg-brand-700"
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
                          ? 'border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100'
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

      <GestionProfesionales abierto={gestionAbierta} profesionales={profesionales}
        soloProfesionalId={esTecnologo ? sesion?.profesionalId ?? null : null}
        onCerrar={() => setGestionAbierta(false)} onGuardado={cargarProfesionales} />

      <Modal abierto={modalAbierto} titulo="Nueva cita" onCerrar={() => setModalAbierto(false)}>
        <div className="grid gap-3">
          {errorFormulario && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorFormulario}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="etiqueta" htmlFor="cita-paciente">Paciente</label>
              <input
                id="cita-paciente"
                className="campo"
                value={formulario.pacienteNombre}
                onChange={(evento) => setFormulario({ ...formulario, pacienteNombre: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="cita-rut">RUT</label>
              <input
                id="cita-rut"
                className="campo"
                value={formulario.pacienteRut}
                onChange={(evento) =>
                  setFormulario({ ...formulario, pacienteRut: formatearRut(evento.target.value) })
                }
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
              <label className="etiqueta" htmlFor="cita-profesional">Tecnólogo</label>
              {unicoProfesional ? (
                <input
                  id="cita-profesional"
                  className="campo"
                  value={`${unicoProfesional.nombre} · ${unicoProfesional.duracionMinutos} min`}
                  readOnly
                  aria-describedby="cita-profesional-nota"
                />
              ) : (
                <select
                  id="cita-profesional"
                  className="campo"
                  value={formulario.profesionalId}
                  onChange={(evento) =>
                    setFormulario({ ...formulario, profesionalId: evento.target.value, hora: '' })
                  }
                >
                  <option value="">Seleccione un tecnólogo</option>
                  {profesionalesActivos.map((profesional) => (
                    <option key={profesional.id} value={profesional.id}>
                      {profesional.nombre} · {profesional.duracionMinutos} min
                    </option>
                  ))}
                </select>
              )}
              {unicoProfesional && (
                <p id="cita-profesional-nota" className="mt-1 text-xs text-slate-500">
                  {esTecnologo
                    ? 'Sus citas quedan a su nombre: usted es quien atiende.'
                    : 'Es el único tecnólogo activo de la óptica, así que queda determinado.'}
                </p>
              )}
              {cargandoProfesionales && <p className="mt-1 text-xs text-slate-500">Cargando tecnólogos…</p>}
              {!cargandoProfesionales && profesionalesActivos.length === 0 && errorProfesionales == null && (
                <p className="mt-1 text-xs text-slate-500">
                  {puedeAdministrar
                    ? 'Agregue un tecnólogo con horarios para agendar.'
                    : 'Solicite al administrador que registre un tecnólogo con horarios.'}
                </p>
              )}
            </div>
            <div>
              <label className="etiqueta" htmlFor="cita-box">Box</label>
              <input
                id="cita-box"
                className="campo"
                value={formulario.box}
                onChange={(evento) => setFormulario({ ...formulario, box: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="cita-fecha">Fecha</label>
              <input
                id="cita-fecha"
                type="date"
                min={hoyIso()}
                className="campo"
                value={formulario.fecha}
                onChange={(evento) => setFormulario({ ...formulario, fecha: evento.target.value, hora: '' })}
              />
            </div>
            <HorasDisponibles profesionalId={formulario.profesionalId} fecha={formulario.fecha}
              hora={formulario.hora} onChange={(hora) => setFormulario((actual) => ({ ...actual, hora }))}
              version={versionHoras} />
          </div>
          <div>
            <label className="etiqueta" htmlFor="cita-notas">Notas</label>
            <textarea
              id="cita-notas"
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
