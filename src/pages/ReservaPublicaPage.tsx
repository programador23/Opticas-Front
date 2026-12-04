import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Aviso, Cargando, MensajeError } from '../components/Comunes'
import HorasDisponibles from '../components/HorasDisponibles'
import TelefonoChileInput from '../components/TelefonoChileInput'
import { Isotipo } from '../components/Marca'
import { formatearRut, formatoFecha, hoyIso, normalizarTelefonoChile, validarRut } from '../lib/formato'
import { aplicarColorMarca } from '../lib/paleta'
import { urlLogoOptica } from '../services/apiClientes'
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

  // Con un solo tecnologo disponible la eleccion deja de ser una decision.
  const unicoProfesional = useMemo(
    () => (optica && optica.profesionales.length === 1 ? optica.profesionales[0] : null),
    [optica],
  )

  // La pagina publica usa el color de la optica, no el de la sesion.
  useEffect(() => {
    aplicarColorMarca(optica?.colorMarca)
  }, [optica?.colorMarca])

  useEffect(() => {
    if (unicoProfesional) setProfesionalId(String(unicoProfesional.id))
  }, [unicoProfesional])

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
    <main className="min-h-screen bg-brand-950 px-4 py-10">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_20%,#254eeb55,transparent_55%),radial-gradient(circle_at_80%_70%,#1fa38544,transparent_50%)]" />
      <div className="relative mx-auto grid w-full max-w-lg gap-5">
        {cargando && (
          <div className="rounded-2xl bg-white p-6 shadow-2xl">
            <Cargando texto="Cargando reserva…" />
          </div>
        )}
        {error != null && (
          <div className="rounded-2xl bg-white p-6 shadow-2xl">
            <MensajeError error={error} />
          </div>
        )}
        {!cargando && optica && (
          <>
            <header className="text-center">
              <Isotipo
                tamano={56}
                className="mx-auto mb-3"
                logoUrl={optica.logoHash ? urlLogoOptica(optica.opticaId, optica.logoHash) : null}
                color={optica.colorMarca}
              />
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80">
                Reserva de horas
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                {optica.nombre}
              </h1>
              <p className="mt-1 text-sm text-white/80">
                Elige un tecnólogo médico y un horario disponible.
              </p>
            </header>

            {confirmacion ? (
              <div className="rounded-2xl bg-white p-6 shadow-2xl">
                <div className="mb-4 grid place-items-center">
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-100">
                    <svg aria-hidden="true" className="h-7 w-7 text-emerald-600" fill="none"
                      viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                  </span>
                </div>
                <h2 className="text-center text-lg font-bold text-slate-900">¡Hora reservada!</h2>
                <p className="mt-2 text-center text-sm text-slate-600">
                  Te esperamos el <span className="font-semibold text-slate-900">{formatoFecha(confirmacion.inicio)}</span> a
                  las <span className="font-semibold text-slate-900">{confirmacion.inicio.slice(11, 16)}</span> con{' '}
                  <span className="font-semibold text-slate-900">{confirmacion.profesionalNombre}</span>.
                </p>
                <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
                  Guarda estos datos. Si necesitas cambiarla, contacta directamente a la óptica.
                </p>
              </div>
            ) : optica.profesionales.length === 0 ? (
              <div className="rounded-2xl bg-white p-6 shadow-2xl">
                <Aviso tipo="alerta">Por ahora no hay tecnólogos disponibles para reservar.</Aviso>
              </div>
            ) : (
              <form
                className="grid gap-4 rounded-2xl bg-white p-6 shadow-2xl"
                onSubmit={(evento) => void reservar(evento)}
              >
                <div>
                  <label className="etiqueta" htmlFor="reserva-profesional">Tecnólogo médico</label>
                  {unicoProfesional ? (
                    <input id="reserva-profesional" className="campo" readOnly
                      value={`${unicoProfesional.nombre} · ${unicoProfesional.duracionMinutos} min`} />
                  ) : (
                    <select id="reserva-profesional" className="campo" required value={profesionalId}
                      onChange={(evento) => { setProfesionalId(evento.target.value); setHora('') }}>
                      <option value="">Seleccione un tecnólogo</option>
                      {optica.profesionales.map((profesional) => (
                        <option key={profesional.id} value={profesional.id}>{profesional.nombre} · {profesional.duracionMinutos} min</option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="etiqueta" htmlFor="reserva-fecha">Fecha</label>
                  <input id="reserva-fecha" className="campo" type="date" min={hoyIso()} required value={fecha}
                    onChange={(evento) => { setFecha(evento.target.value); setHora('') }} />
                </div>
                <HorasDisponibles profesionalId={profesionalId} fecha={fecha} hora={hora} onChange={setHora}
                  slug={slug} version={version} />

                <hr className="my-1 border-slate-200" />
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tus datos</p>

                <div>
                  <label className="etiqueta" htmlFor="reserva-nombre">Nombre completo</label>
                  <input id="reserva-nombre" className="campo" autoComplete="name" required maxLength={150}
                    value={nombre} onChange={(evento) => setNombre(evento.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="etiqueta" htmlFor="reserva-rut">RUT (opcional)</label>
                    <input id="reserva-rut" className="campo" placeholder="12345678-5" value={rut}
                      onChange={(evento) => setRut(formatearRut(evento.target.value))} />
                  </div>
                  <div>
                    <label className="etiqueta" htmlFor="reserva-telefono">Teléfono</label>
                    <TelefonoChileInput id="reserva-telefono" value={telefono} onChange={setTelefono} />
                  </div>
                </div>
                {errorFormulario != null && <MensajeError error={errorFormulario} />}
                <button className="boton-primario w-full" type="submit" disabled={enviando || !hora}>
                  {enviando ? 'Reservando…' : 'Reservar hora'}
                </button>
              </form>
            )}

            <p className="text-center text-xs text-white/70">
              Reserva gestionada con Enfoca · Software para ópticas
            </p>
          </>
        )}
      </div>
    </main>
  )
}

export default ReservaPublicaPage
