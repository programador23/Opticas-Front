import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import { formatoFechaHora } from '../lib/formato'
import type { Atencion } from '../lib/tipos'
import { misAtenciones } from '../services/apiAtenciones'
import FichaClinicaPage from './FichaClinicaPage'

/**
 * Fichas clinicas del tecnologo: las atenciones que el mismo registro. Desde
 * aqui abre el historial completo del paciente y agrega nuevas atenciones.
 */
const MisFichasPage = () => {
  const navegar = useNavigate()
  const [atenciones, setAtenciones] = useState<Atencion[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [fichaDe, setFichaDe] = useState<{ id: number; nombre: string } | null>(null)
  const [texto, setTexto] = useState('')

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    misAtenciones(texto || undefined)
      .then(setAtenciones)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [texto])

  useEffect(cargar, [cargar])

  return (
    <div className="grid gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Ficha clínica
          </p>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
            Mis atenciones
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Atenciones que usted registró. {atenciones.length} en total.
          </p>
        </div>
      </header>

      <section className="tarjeta p-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-slate-600">Buscar paciente</span>
          <input
            className="campo"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            placeholder="Nombre o RUT del paciente"
          />
        </label>
      </section>

      {error != null && <MensajeError error={error} onReintentar={cargar} />}

      {cargando ? (
        <Cargando texto="Cargando atenciones…" />
      ) : atenciones.length === 0 ? (
        <MensajeVacio>
          Aún no ha registrado atenciones. Abra la ficha de un paciente desde «Mis Recetas».
        </MensajeVacio>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2">Fecha</th>
                <th className="px-3 py-2">Paciente</th>
                <th className="px-3 py-2">Diagnóstico</th>
                <th className="px-3 py-2">AV lejos CC</th>
                <th className="px-3 py-2">PIO</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {atenciones.map((atencion) => (
                <tr key={atencion.id} className="border-b border-slate-100 last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                    {formatoFechaHora(atencion.fechaHora)}
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-semibold text-slate-900">{atencion.clienteNombre}</p>
                    <p className="text-xs text-slate-500">{atencion.clienteRut}</p>
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {atencion.diagnosticoCie10 ?? '—'}
                    {atencion.diagnosticoTexto ? ` · ${atencion.diagnosticoTexto}` : ''}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                    {atencion.avLejosOdCc ?? '—'} / {atencion.avLejosOiCc ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                    {atencion.pioOd ?? '—'} / {atencion.pioOi ?? '—'}
                  </td>
                  <td className="px-3 py-2">
                    {atencion.derivado ? (
                      <span className="chip bg-amber-100 text-amber-800 ring-amber-200">
                        Derivado
                      </span>
                    ) : (
                      <span className="chip bg-slate-100 text-slate-700 ring-slate-200">
                        Atendido
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      className="text-xs font-semibold text-brand-700 hover:underline"
                      onClick={() =>
                        setFichaDe({
                          id: atencion.clienteId,
                          nombre: atencion.clienteNombre ?? '',
                        })
                      }
                    >
                      Ver ficha
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
              navegar('/mis-recetas', { state: { atencion } })
            }}
          />
        ) : null}
      </Modal>
    </div>
  )
}

export default MisFichasPage
