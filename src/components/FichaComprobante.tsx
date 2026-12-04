import { formatoFechaHora } from '../lib/formato'
import type { Atencion } from '../lib/tipos'

const valor = (dato: number | null) => (dato == null ? '—' : String(dato))

const CIE10: Record<string, string> = {
  'H52.0': 'Hipermetropía',
  'H52.1': 'Miopía',
  'H52.2': 'Astigmatismo',
  'H52.4': 'Presbicia',
  'H52.5': 'Trastornos de la acomodación',
  'H53.0': 'Ambliopía por anisometropía',
  'H25.9': 'Catarata senil',
  'H40.9': 'Glaucoma',
}

/**
 * Ficha clínica imprimible. Decreto 41/2012: la ficha debe ser clara, legible
 * y conservar el registro cronológico de la atención.
 */
const FichaComprobante = ({ atencion }: { atencion: Atencion }) => (
  <div className="comprobante rounded-xl border border-slate-300 bg-white p-6">
    <div className="text-center">
      <h3 className="text-base font-bold uppercase tracking-wide">Ficha Clínica</h3>
      <p className="text-xs text-slate-500">Atención optométrica — D. 41/2012 MINSAL</p>
      <p className="mt-1 text-sm font-semibold">{formatoFechaHora(atencion.fechaHora)}</p>
    </div>

    <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
      <div>
        <dt className="text-xs uppercase text-slate-500">Paciente</dt>
        <dd className="font-semibold">{atencion.clienteNombre}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">RUT</dt>
        <dd className="font-semibold">{atencion.clienteRut}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Profesional</dt>
        <dd>{atencion.profesionalNombre}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Registro</dt>
        <dd>N.º {atencion.id}</dd>
      </div>
    </dl>

    <section className="mt-4">
      <h4 className="border-b border-slate-300 pb-1 text-xs font-bold uppercase tracking-wide">
        Motivo y antecedentes
      </h4>
      <dl className="mt-2 grid gap-1 text-sm">
        <div>
          <dt className="text-xs uppercase text-slate-500">Motivo de consulta</dt>
          <dd>{atencion.motivoConsulta ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-slate-500">Antecedentes</dt>
          <dd>{atencion.antecedentes ?? '—'}</dd>
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          <span>Usa lentes: {atencion.usaLentes ? 'Sí' : 'No'}</span>
          <span>Cirugía refractiva: {atencion.cirugiaRefractiva ? 'Sí' : 'No'}</span>
          <span>Diabetes: {atencion.diabetes ? 'Sí' : 'No'}</span>
        </div>
      </dl>
    </section>

    <section className="mt-4">
      <h4 className="border-b border-slate-300 pb-1 text-xs font-bold uppercase tracking-wide">
        Agudeza visual (decimal)
      </h4>
      <table className="mt-2 w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase text-slate-500">
            <th className="py-1"></th>
            <th className="py-1">OD</th>
            <th className="py-1">OI</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="py-1 text-slate-600">Lejos sin corrección</td>
            <td className="py-1">{valor(atencion.avLejosOdSc)}</td>
            <td className="py-1">{valor(atencion.avLejosOiSc)}</td>
          </tr>
          <tr>
            <td className="py-1 text-slate-600">Lejos con corrección</td>
            <td className="py-1">{valor(atencion.avLejosOdCc)}</td>
            <td className="py-1">{valor(atencion.avLejosOiCc)}</td>
          </tr>
          <tr>
            <td className="py-1 text-slate-600">Cerca sin corrección</td>
            <td className="py-1">{valor(atencion.avCercaOdSc)}</td>
            <td className="py-1">{valor(atencion.avCercaOiSc)}</td>
          </tr>
          <tr>
            <td className="py-1 text-slate-600">Cerca con corrección</td>
            <td className="py-1">{valor(atencion.avCercaOdCc)}</td>
            <td className="py-1">{valor(atencion.avCercaOiCc)}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section className="mt-4">
      <h4 className="border-b border-slate-300 pb-1 text-xs font-bold uppercase tracking-wide">
        Refracción objetiva y presión intraocular
      </h4>
      <table className="mt-2 w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase text-slate-500">
            <th className="py-1"></th>
            <th className="py-1">Esfera</th>
            <th className="py-1">Cilindro</th>
            <th className="py-1">Eje</th>
            <th className="py-1">PIO</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="py-1 font-semibold">OD</td>
            <td className="py-1">{valor(atencion.objOdEsfera)}</td>
            <td className="py-1">{valor(atencion.objOdCilindro)}</td>
            <td className="py-1">{valor(atencion.objOdEje)}</td>
            <td className="py-1">{valor(atencion.pioOd)} mmHg</td>
          </tr>
          <tr>
            <td className="py-1 font-semibold">OI</td>
            <td className="py-1">{valor(atencion.objOiEsfera)}</td>
            <td className="py-1">{valor(atencion.objOiCilindro)}</td>
            <td className="py-1">{valor(atencion.objOiEje)}</td>
            <td className="py-1">{valor(atencion.pioOi)} mmHg</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section className="mt-4">
      <h4 className="border-b border-slate-300 pb-1 text-xs font-bold uppercase tracking-wide">
        Diagnóstico y plan
      </h4>
      <dl className="mt-2 grid gap-1 text-sm">
        <div>
          <dt className="text-xs uppercase text-slate-500">Impresión diagnóstica</dt>
          <dd>
            {atencion.diagnosticoCie10
              ? `${atencion.diagnosticoCie10} — ${CIE10[atencion.diagnosticoCie10] ?? ''}`
              : '—'}
            {atencion.diagnosticoTexto ? ` · ${atencion.diagnosticoTexto}` : ''}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-slate-500">Plan</dt>
          <dd>{atencion.plan ?? '—'}</dd>
        </div>
        {atencion.derivado ? (
          <div>
            <dt className="text-xs uppercase text-slate-500">Derivación al oftalmólogo</dt>
            <dd className="font-semibold">{atencion.motivoDerivacion ?? '—'}</dd>
          </div>
        ) : null}
      </dl>
    </section>

    <div className="mt-8 grid grid-cols-2 gap-8 text-center text-xs">
      <div>
        <div className="border-t border-slate-400 pt-1">Firma del profesional</div>
        <p className="mt-1 text-slate-600">{atencion.profesionalNombre}</p>
      </div>
      <div>
        <div className="border-t border-slate-400 pt-1">Timbre</div>
      </div>
    </div>

    {atencion.hashSha256 ? (
      <div className="mt-6 border-t border-slate-300 pt-2 text-[10px] leading-tight text-slate-500">
        <p className="font-semibold uppercase tracking-wide">Firma electrónica simple</p>
        <p className="mt-1 break-all font-mono">SHA-256: {atencion.hashSha256}</p>
        <p className="mt-1">
          Firmado el {formatoFechaHora(atencion.firmadoEn ?? atencion.creadoEn)}
          {atencion.firmaValida ? ' · Integridad verificada' : ' · ADVERTENCIA: contenido alterado'}
        </p>
      </div>
    ) : null}
  </div>
)

export default FichaComprobante
