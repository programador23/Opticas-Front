import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Cargando, MensajeError, Modal } from '../components/Comunes'
import BuscadorCliente from '../components/BuscadorCliente'
import type { ClienteSeleccionado } from '../components/BuscadorCliente'
import { IconoChevronDerecha } from '../components/Iconos'
import FichaClinicaPage from './FichaClinicaPage'
import { formatoFechaHora } from '../lib/formato'
import { useSesion } from '../lib/SesionContexto'
import type { Atencion, Cita } from '../lib/tipos'
import { misAtenciones } from '../services/apiAtenciones'
import { clientePorRut } from '../services/apiClientes'
import { solicitar } from '../services/clienteHttp'

const hoy = () => new Date().toISOString().slice(0, 10)

const InicioTecnologoPage = () => {
  const { sesion } = useSesion()
  const navegar = useNavigate()
  const [citas, setCitas] = useState<Cita[]>([])
  const [atenciones, setAtenciones] = useState<Atencion[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState<ClienteSeleccionado | null>(null)
  const [fichaDe, setFichaDe] = useState<{ id: number; nombre: string } | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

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

  /**
   * Busca al paciente de la cita por su RUT y abre su ficha. Si la cita no
   * tiene RUT no hay nada que buscar: se avisa al usuario.
   */
  const buscarPorRut = async (rut: string | null) => {
    if (!rut) {
      setAviso('Esta cita no tiene RUT registrado. Búsquelo por nombre.')
      return
    }
    setAviso(null)
    try {
      const encontrado = await clientePorRut(rut)
      setPacienteSeleccionado({
        id: encontrado.id,
        rut: encontrado.rut,
        rutFormateado: encontrado.rutFormateado,
        nombreCompleto: encontrado.nombreCompleto,
        telefonoWhatsapp: encontrado.telefonoWhatsapp,
      })
      setFichaDe({ id: encontrado.id, nombre: encontrado.nombreCompleto })
    } catch {
      setAviso(`No se encontró un paciente con RUT ${rut}.`)
    }
  }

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

      {aviso ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{aviso}</p>
      ) : null}

      <section className="tarjeta p-4">
        <p className="mb-3 text-sm font-semibold text-slate-700">Buscar o agregar paciente</p>
        <BuscadorCliente
          cliente={pacienteSeleccionado}
          onSeleccionar={(seleccionado) => {
            setPacienteSeleccionado(seleccionado)
            if (seleccionado) {
              setFichaDe({ id: seleccionado.id, nombre: seleccionado.nombreCompleto })
            }
          }}
        />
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
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-800">
                          {cita.pacienteNombre}
                        </p>
                        <p className="text-xs text-slate-500">
                          {cita.inicio.slice(11, 16)}
                          {cita.pacienteRut ? ` · ${cita.pacienteRut}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="chip bg-slate-100 text-slate-700 ring-slate-200">
                          {cita.estado}
                        </span>
                        <button
                          type="button"
                          className="rounded-md p-1 text-brand-700 transition hover:bg-brand-50"
                          title="Buscar la ficha de este paciente"
                          aria-label={`Buscar la ficha de ${cita.pacienteNombre}`}
                          onClick={() => buscarPorRut(cita.pacienteRut)}
                        >
                          <IconoChevronDerecha className="h-4 w-4" />
                        </button>
                      </div>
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
            onEmitirReceta={(atencion) => {
              setFichaDe(null)
              cargar()
              navegar('/mis-recetas', { state: { atencion } })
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
