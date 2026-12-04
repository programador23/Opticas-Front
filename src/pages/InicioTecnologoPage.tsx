import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Cargando, MensajeError, Modal } from '../components/Comunes'
import FichaClinicaPage from './FichaClinicaPage'
import { formatoFechaHora } from '../lib/formato'
import { useSesion } from '../lib/SesionContexto'
import type { Atencion, Cita, Cliente } from '../lib/tipos'
import { misAtenciones } from '../services/apiAtenciones'
import { buscarClientes } from '../services/apiClientes'
import { solicitar } from '../services/clienteHttp'

const hoy = () => new Date().toISOString().slice(0, 10)

const InicioTecnologoPage = () => {
  const { sesion } = useSesion()
  const [citas, setCitas] = useState<Cita[]>([])
  const [atenciones, setAtenciones] = useState<Atencion[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [texto, setTexto] = useState('')
  const [pacientes, setPacientes] = useState<Cliente[]>([])
  const [buscando, setBuscando] = useState(false)
  const [fichaDe, setFichaDe] = useState<{ id: number; nombre: string } | null>(null)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    Promise.all([solicitar<Cita[]>('/api/agenda', { fecha: hoy() }), misAtenciones()])
      .then(([listaCitas, listaAtenciones]) => {
        setCitas(listaCitas)
        setAtenciones(listaAtenciones)
      })
      .catch(setError)
      .finally(() => setCargando(false))
  }, [])

  useEffect(cargar, [cargar])

  useEffect(() => {
    const limpio = texto.trim()
    if (limpio.length < 2) {
      setPacientes([])
      return
    }
    setBuscando(true)
    const temporizador = setTimeout(() => {
      buscarClientes(limpio, 0, 8)
        .then((pagina) => setPacientes(pagina.contenido))
        .catch(() => setPacientes([]))
        .finally(() => setBuscando(false))
    }, 300)
    return () => clearTimeout(temporizador)
  }, [texto])

  const atencionesHoy = atenciones.filter(
    (atencion) => atencion.fechaHora.slice(0, 10) === hoy(),
  )
  const derivadas = atenciones.filter((atencion) => atencion.derivado).length

  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Inicio
        </p>
        <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
          Hola, {sesion?.nombre ?? 'tecnólogo'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Resumen de su jornada en {sesion?.opticaNombre ?? 'la óptica'}.
        </p>
      </header>

      {error != null && <MensajeError error={error} onReintentar={cargar} />}

      <section className="tarjeta p-4">
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-slate-600">Buscar paciente</span>
          <input
            className="campo"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            placeholder="Nombre o RUT del paciente"
          />
        </label>
        {texto.trim().length >= 2 ? (
          <div className="mt-3 grid gap-2">
            {buscando ? (
              <p className="text-sm text-slate-500">Buscando…</p>
            ) : pacientes.length === 0 ? (
              <p className="text-sm text-slate-500">Sin resultados para «{texto.trim()}».</p>
            ) : (
              pacientes.map((paciente) => (
                <button
                  key={paciente.id}
                  type="button"
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-left text-sm transition hover:border-brand-300 hover:bg-slate-50"
                  onClick={() =>
                    setFichaDe({ id: paciente.id, nombre: paciente.nombreCompleto })
                  }
                >
                  <span>
                    <span className="font-semibold text-slate-800">
                      {paciente.nombreCompleto}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">{paciente.rut}</span>
                  </span>
                  <span className="text-xs font-semibold text-brand-700">Ver ficha</span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </section>

      {cargando ? (
        <Cargando texto="Cargando resumen…" />
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tarjeta etiqueta="Citas de hoy" valor={citas.length} />
            <Tarjeta etiqueta="Atenciones de hoy" valor={atencionesHoy.length} />
            <Tarjeta etiqueta="Atenciones totales" valor={atenciones.length} />
            <Tarjeta etiqueta="Derivadas" valor={derivadas} acento="amber" />
          </section>

          <section className="grid gap-3 lg:grid-cols-2">
            <article className="tarjeta p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">Agenda de hoy</h2>
                <Link to="/agenda" className="text-xs font-semibold text-brand-700 hover:underline">
                  Ver agenda
                </Link>
              </div>
              {citas.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No hay citas agendadas para hoy.</p>
              ) : (
                <ul className="mt-3 grid gap-2">
                  {citas.slice(0, 5).map((cita) => (
                    <li
                      key={cita.id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">{cita.pacienteNombre}</p>
                        <p className="text-xs text-slate-500">
                          {cita.inicio.slice(11, 16)}
                        </p>
                      </div>
                      <span className="chip bg-slate-100 text-slate-700 ring-slate-200">
                        {cita.estado}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <article className="tarjeta p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">Últimas atenciones</h2>
                <Link
                  to="/mis-fichas"
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  Ver fichas
                </Link>
              </div>
              {atenciones.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">Aún no ha registrado atenciones.</p>
              ) : (
                <ul className="mt-3 grid gap-2">
                  {atenciones.slice(0, 5).map((atencion) => (
                    <li
                      key={atencion.id}
                      className="rounded-lg border border-slate-100 px-3 py-2 text-sm"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-slate-800">{atencion.clienteNombre}</p>
                        {atencion.derivado ? (
                          <span className="chip bg-amber-100 text-amber-800 ring-amber-200">
                            Derivado
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-slate-500">
                        {formatoFechaHora(atencion.fechaHora)}
                        {atencion.diagnosticoCie10 ? ` · ${atencion.diagnosticoCie10}` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </section>
        </>
      )}

      <Modal
        abierto={fichaDe !== null}
        titulo="Ficha clínica"
        onCerrar={() => {
          setFichaDe(null)
          cargar()
        }}
        ancho="completo"
      >
        {fichaDe ? (
          <FichaClinicaPage
            clienteId={fichaDe.id}
            clienteNombre={fichaDe.nombre}
            onCerrar={() => {
              setFichaDe(null)
              cargar()
            }}
          />
        ) : null}
      </Modal>
    </div>
  )
}

const Tarjeta = ({
  etiqueta,
  valor,
  acento,
}: {
  etiqueta: string
  valor: number
  acento?: 'amber'
}) => (
  <div className="tarjeta p-4">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</p>
    <p
      className={
        acento === 'amber'
          ? 'mt-1 text-2xl font-extrabold text-amber-600'
          : 'mt-1 text-2xl font-extrabold text-slate-900'
      }
    >
      {valor}
    </p>
  </div>
)


export default InicioTecnologoPage
