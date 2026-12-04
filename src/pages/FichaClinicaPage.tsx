import { useCallback, useEffect, useState } from 'react'
import { Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import FichaClinicaForm from '../components/FichaClinicaForm'
import { formatoFechaHora } from '../lib/formato'
import type { Atencion, AtencionSolicitud } from '../lib/tipos'
import { historialClinico, permisoFicha, registrarAtencion } from '../services/apiAtenciones'

interface Props {
  clienteId: number
  clienteNombre: string
  onCerrar: () => void
  /** Si se indica, tras guardar la ficha se abre la receta precargada. */
  onEmitirReceta?: (atencion: Atencion) => void
}

const FichaClinicaPage = ({ clienteId, clienteNombre, onCerrar, onEmitirReceta }: Props) => {
  const [atenciones, setAtenciones] = useState<Atencion[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [nueva, setNueva] = useState(false)
  const [detalle, setDetalle] = useState<Atencion | null>(null)
  const [puedeCrear, setPuedeCrear] = useState(false)

  useEffect(() => {
    permisoFicha()
      .then((permiso) => setPuedeCrear(permiso.puedeCrear))
      .catch(() => setPuedeCrear(false))
  }, [])

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    historialClinico(clienteId)
      .then(setAtenciones)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [clienteId])

  useEffect(cargar, [cargar])

  const guardar = async (solicitud: AtencionSolicitud) => {
    const creada = await registrarAtencion(solicitud)
    setNueva(false)
    cargar()
    return creada
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Ficha clínica</p>
          <h2 className="text-lg font-semibold text-slate-900">{clienteNombre}</h2>
        </div>
        <div className="flex gap-2">
          <button type="button" className="boton-secundario" onClick={onCerrar}>
            Cerrar
          </button>
          {puedeCrear ? (
            <button type="button" className="boton-primario" onClick={() => setNueva(true)}>
              + Nueva atención
            </button>
          ) : null}
        </div>
      </div>

      {error ? <MensajeError error={error} /> : null}

      <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
        <span aria-hidden="true">🔒</span>
        <span>
          Este acceso queda registrado en la auditoría con su usuario, fecha y dirección IP
          (Ley 21.719 sobre datos personales).
        </span>
      </p>

      {cargando ? (
        <Cargando />
      ) : atenciones.length === 0 ? (
        <MensajeVacio>Este paciente aún no tiene atenciones registradas.</MensajeVacio>
      ) : (
        <div className="grid gap-3">
          {atenciones.map((atencion) => (
            <article
              key={atencion.id}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {formatoFechaHora(atencion.fechaHora)}
                  </p>
                  <p className="text-xs text-slate-500">{atencion.profesionalNombre}</p>
                </div>
                <div className="flex items-center gap-2">
                  {atencion.derivado ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                      Derivado
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="boton-secundario"
                    onClick={() => setDetalle(atencion)}
                  >
                    Ver
                  </button>
                </div>
              </div>
              {atencion.motivoConsulta ? (
                <p className="mt-2 text-sm text-slate-600">{atencion.motivoConsulta}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                {atencion.diagnosticoCie10 ? (
                  <span>
                    CIE-10 <strong className="text-slate-700">{atencion.diagnosticoCie10}</strong>
                  </span>
                ) : null}
                {atencion.avLejosOdCc != null || atencion.avLejosOiCc != null ? (
                  <span>
                    AV lejos CC: {atencion.avLejosOdCc ?? '—'} / {atencion.avLejosOiCc ?? '—'}
                  </span>
                ) : null}
                {atencion.pioOd != null || atencion.pioOi != null ? (
                  <span>
                    PIO: {atencion.pioOd ?? '—'} / {atencion.pioOi ?? '—'} mmHg
                  </span>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal abierto={nueva} titulo="Nueva atención" onCerrar={() => setNueva(false)} ancho="completo">
        <FichaClinicaForm
          clienteId={clienteId}
          clienteNombre={clienteNombre}
          onGuardar={guardar}
          onCancelar={() => setNueva(false)}
          onGuardada={(atencion) => {
            if (onEmitirReceta) {
              onEmitirReceta(atencion)
            }
          }}
        />
      </Modal>

      <Modal
        abierto={detalle !== null}
        titulo="Detalle de la atención"
        onCerrar={() => setDetalle(null)}
        ancho="amplio"
      >
        {detalle ? <DetalleAtencion atencion={detalle} /> : null}
      </Modal>
    </div>
  )
}

const valor = (dato: number | null) => (dato == null ? '—' : String(dato))

const DetalleAtencion = ({ atencion }: { atencion: Atencion }) => (
  <div className="grid gap-4 text-sm">
    <dl className="grid gap-2 sm:grid-cols-2">
      <div>
        <dt className="text-xs font-semibold uppercase text-slate-500">Fecha</dt>
        <dd className="text-slate-800">{formatoFechaHora(atencion.fechaHora)}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase text-slate-500">Profesional</dt>
        <dd className="text-slate-800">{atencion.profesionalNombre}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase text-slate-500">Motivo</dt>
        <dd className="text-slate-800">{atencion.motivoConsulta ?? '—'}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase text-slate-500">Antecedentes</dt>
        <dd className="text-slate-800">{atencion.antecedentes ?? '—'}</dd>
      </div>
    </dl>

    <div className="flex flex-wrap gap-2 text-xs">
      {atencion.usaLentes ? <span className="chip bg-slate-100 text-slate-700">Usa lentes</span> : null}
      {atencion.cirugiaRefractiva ? (
        <span className="chip bg-slate-100 text-slate-700">Cirugía refractiva</span>
      ) : null}
      {atencion.diabetes ? <span className="chip bg-slate-100 text-slate-700">Diabetes</span> : null}
    </div>

    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="px-3 py-2">Agudeza visual</th>
            <th className="px-3 py-2">OD</th>
            <th className="px-3 py-2">OI</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <tr>
            <td className="px-3 py-2 text-slate-600">Lejos sin corrección</td>
            <td className="px-3 py-2">{valor(atencion.avLejosOdSc)}</td>
            <td className="px-3 py-2">{valor(atencion.avLejosOiSc)}</td>
          </tr>
          <tr>
            <td className="px-3 py-2 text-slate-600">Lejos con corrección</td>
            <td className="px-3 py-2">{valor(atencion.avLejosOdCc)}</td>
            <td className="px-3 py-2">{valor(atencion.avLejosOiCc)}</td>
          </tr>
          <tr>
            <td className="px-3 py-2 text-slate-600">Cerca sin corrección</td>
            <td className="px-3 py-2">{valor(atencion.avCercaOdSc)}</td>
            <td className="px-3 py-2">{valor(atencion.avCercaOiSc)}</td>
          </tr>
          <tr>
            <td className="px-3 py-2 text-slate-600">Cerca con corrección</td>
            <td className="px-3 py-2">{valor(atencion.avCercaOdCc)}</td>
            <td className="px-3 py-2">{valor(atencion.avCercaOiCc)}</td>
          </tr>
          <tr>
            <td className="px-3 py-2 text-slate-600">Refracción objetiva</td>
            <td className="px-3 py-2">
              {valor(atencion.objOdEsfera)} / {valor(atencion.objOdCilindro)} × {valor(atencion.objOdEje)}
            </td>
            <td className="px-3 py-2">
              {valor(atencion.objOiEsfera)} / {valor(atencion.objOiCilindro)} × {valor(atencion.objOiEje)}
            </td>
          </tr>
          <tr>
            <td className="px-3 py-2 text-slate-600">Presión intraocular</td>
            <td className="px-3 py-2">{valor(atencion.pioOd)} mmHg</td>
            <td className="px-3 py-2">{valor(atencion.pioOi)} mmHg</td>
          </tr>
        </tbody>
      </table>
    </div>

    <dl className="grid gap-2">
      <div>
        <dt className="text-xs font-semibold uppercase text-slate-500">Diagnóstico</dt>
        <dd className="text-slate-800">
          {atencion.diagnosticoCie10 ? `${atencion.diagnosticoCie10} — ` : ''}
          {atencion.diagnosticoTexto ?? '—'}
        </dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase text-slate-500">Plan</dt>
        <dd className="text-slate-800">{atencion.plan ?? '—'}</dd>
      </div>
      {atencion.derivado ? (
        <div className="rounded-lg bg-amber-50 px-3 py-2">
          <dt className="text-xs font-semibold uppercase text-amber-800">Derivación</dt>
          <dd className="text-amber-900">{atencion.motivoDerivacion ?? '—'}</dd>
        </div>
      ) : null}
    </dl>
  </div>
)

export default FichaClinicaPage
