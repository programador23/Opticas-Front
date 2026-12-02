import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Aviso, Cargando, MensajeError } from '../components/Comunes'
import HorasDisponibles from '../components/HorasDisponibles'
import TelefonoChileInput from '../components/TelefonoChileInput'
import { formatoFecha, hoyIso, normalizarTelefonoChile, validarRut } from '../lib/formato'
import { crearReservaPublica, obtenerReservaPublica, type ReservaPublica } from '../services/apiAgenda'

const ReservaPublicaPage = () => {
  const { slug = '' } = useParams()
  const [optica, setOptica] = useState<ReservaPublica | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [errorFormulario, setErrorFormulario] = useState<unknown>(null)
  const [profesionalId, setProfesionalId] = useState('')
  const [fecha, setFecha] = useState(hoyIso())
  const [hora, setHora] = useState('')
  const [nombre, setNombre] = useState('')
  const [rut, setRut] = useState('')
  const [telefono, setTelefono] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [version, setVersion] = useState(0)
  const [confirmacion, setConfirmacion] = useState<{ inicio: string; fin: string; profesionalNombre: string } | null>(null)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError(null)
    setOptica(null)
    setErrorFormulario(null)
    setConfirmacion(null)
    setProfesionalId('')
    setFecha(hoyIso())
    setHora('')
    setNombre('')
    setRut('')
    setTelefono('')
    obtenerReservaPublica(slug)
      .then((resultado) => { if (vigente) setOptica(resultado) })
      .catch((ex: unknown) => { if (vigente) setError(ex) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [slug])

  const reservar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setErrorFormulario(null)
    if (!nombre.trim() || !profesionalId || !fecha || !hora || telefono.length !== 9) {
      setErrorFormulario(new Error('Complete su nombre, teléfono de 9 dígitos y una hora disponible.'))
      return
    }
    if (rut.trim() && !validarRut(rut)) {
      setErrorFormulario(new Error('El RUT no es válido.'))
      return
    }
    setEnviando(true)
    try {
      const resultado = await crearReservaPublica(slug, {
        profesionalId: Number(profesionalId),
        fecha,
        hora,
        pacienteNombre: nombre.trim(),
        pacienteRut: rut.trim() || undefined,
        pacienteTelefono: normalizarTelefonoChile(telefono),
      })
      setConfirmacion(resultado)
    } catch (ex) {
      setErrorFormulario(ex)
      setHora('')
      setVersion((actual) => actual + 1)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto grid max-w-xl gap-5">
        {cargando && <Cargando texto="Cargando reserva…" />}
        {error != null && <MensajeError error={error} />}
        {!cargando && optica && (
          <>
            <header>
              <p className="text-sm font-semibold text-marca-600">{optica.nombre}</p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">Reserva tu hora</h1>
              <p className="mt-1 text-sm text-slate-600">Elige un tecnólogo médico y un horario disponible.</p>
            </header>
            {confirmacion ? (
              <Aviso tipo="exito">
                Tu cita quedó agendada para el {formatoFecha(confirmacion.inicio)} a las {confirmacion.inicio.slice(11, 16)} con {confirmacion.profesionalNombre}.
              </Aviso>
            ) : optica.profesionales.length === 0 ? (
              <Aviso tipo="alerta">Por ahora no hay tecnólogos disponibles para reservar.</Aviso>
            ) : (
              <form className="tarjeta grid gap-4 p-5" onSubmit={(evento) => void reservar(evento)}>
                <div>
                  <label className="etiqueta" htmlFor="reserva-profesional">Tecnólogo médico</label>
                  <select id="reserva-profesional" className="campo" required value={profesionalId}
                    onChange={(evento) => { setProfesionalId(evento.target.value); setHora('') }}>
                    <option value="">Seleccione un tecnólogo</option>
                    {optica.profesionales.map((profesional) => (
                      <option key={profesional.id} value={profesional.id}>{profesional.nombre} · {profesional.duracionMinutos} min</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="etiqueta" htmlFor="reserva-fecha">Fecha</label>
                  <input id="reserva-fecha" className="campo" type="date" min={hoyIso()} required value={fecha}
                    onChange={(evento) => { setFecha(evento.target.value); setHora('') }} />
                </div>
                <HorasDisponibles profesionalId={profesionalId} fecha={fecha} hora={hora} onChange={setHora}
                  slug={slug} version={version} />
                <div>
                  <label className="etiqueta" htmlFor="reserva-nombre">Nombre completo</label>
                  <input id="reserva-nombre" className="campo" autoComplete="name" required maxLength={150}
                    value={nombre} onChange={(evento) => setNombre(evento.target.value)} />
                </div>
                <div>
                  <label className="etiqueta" htmlFor="reserva-rut">RUT (opcional)</label>
                  <input id="reserva-rut" className="campo" placeholder="12.345.678-5" value={rut}
                    onChange={(evento) => setRut(evento.target.value)} />
                </div>
                <div>
                  <label className="etiqueta" htmlFor="reserva-telefono">Teléfono</label>
                  <TelefonoChileInput id="reserva-telefono" value={telefono} onChange={setTelefono} />
                </div>
                {errorFormulario != null && <MensajeError error={errorFormulario} />}
                <button className="boton-primario" type="submit" disabled={enviando || !hora}>
                  {enviando ? 'Reservando…' : 'Reservar hora'}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  )
}

export default ReservaPublicaPage
