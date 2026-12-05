import { useState } from 'react'
import type { Atencion, AtencionSolicitud } from '../lib/tipos'

interface Props {
  clienteId: number
  clienteNombre: string
  onGuardar: (solicitud: AtencionSolicitud) => Promise<Atencion>
  onCancelar: () => void
  /** Se invoca tras guardar, con la atencion creada, para encadenar la receta. */
  onGuardada?: (atencion: Atencion) => void
}

const CIE10 = [
  { codigo: 'H52.0', texto: 'Hipermetropía' },
  { codigo: 'H52.1', texto: 'Miopía' },
  { codigo: 'H52.2', texto: 'Astigmatismo' },
  { codigo: 'H52.4', texto: 'Presbicia' },
  { codigo: 'H52.5', texto: 'Trastornos de la acomodación' },
  { codigo: 'H53.0', texto: 'Ambliopía por anisometropía' },
  { codigo: 'H25.9', texto: 'Catarata senil' },
  { codigo: 'H40.9', texto: 'Glaucoma' },
]

const numero = (valor: string): number | null => {
  if (valor.trim() === '') return null
  const n = Number(valor.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const FichaClinicaForm = ({ clienteId, clienteNombre, onGuardar, onCancelar, onGuardada }: Props) => {
  const [motivo, setMotivo] = useState('')
  const [antecedentes, setAntecedentes] = useState('')
  const [usaLentes, setUsaLentes] = useState(false)
  const [cirugia, setCirugia] = useState(false)
  const [diabetes, setDiabetes] = useState(false)

  const [av, setAv] = useState({
    lejosOdSc: '', lejosOiSc: '', lejosOdCc: '', lejosOiCc: '',
    cercaOdSc: '', cercaOiSc: '', cercaOdCc: '', cercaOiCc: '',
  })
  const [obj, setObj] = useState({
    odEsfera: '', odCilindro: '', odEje: '',
    oiEsfera: '', oiCilindro: '', oiEje: '',
  })
  const [pio, setPio] = useState({ od: '', oi: '' })
  const [cie10, setCie10] = useState('')
  const [diagnostico, setDiagnostico] = useState('')
  const [plan, setPlan] = useState('')
  const [derivado, setDerivado] = useState(false)
  const [motivoDerivacion, setMotivoDerivacion] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const tieneDatosClinicos = () => {
    const algunNumero = (valores: Record<string, string>) =>
      Object.values(valores).some((valor) => valor.trim() !== '')
    return (
      motivo.trim() !== '' ||
      antecedentes.trim() !== '' ||
      usaLentes ||
      cirugia ||
      diabetes ||
      algunNumero(av) ||
      algunNumero(obj) ||
      algunNumero(pio) ||
      cie10 !== '' ||
      diagnostico.trim() !== '' ||
      plan.trim() !== ''
    )
  }

  const enviar = async () => {
    if (derivado && motivoDerivacion.trim() === '') {
      setError('Indique el motivo de la derivación al oftalmólogo.')
      return
    }
    if (!tieneDatosClinicos()) {
      setError(
        'Registre al menos un dato clínico: motivo de consulta, agudeza visual, ' +
          'refracción objetiva, presión intraocular o diagnóstico.',
      )
      return
    }
    setError(null)
    setGuardando(true)
    try {
      const creada = await onGuardar({
        clienteId,
        motivoConsulta: motivo.trim() || null,
        antecedentes: antecedentes.trim() || null,
        usaLentes,
        cirugiaRefractiva: cirugia,
        diabetes,
        avLejosOdSc: numero(av.lejosOdSc),
        avLejosOiSc: numero(av.lejosOiSc),
        avLejosOdCc: numero(av.lejosOdCc),
        avLejosOiCc: numero(av.lejosOiCc),
        avCercaOdSc: numero(av.cercaOdSc),
        avCercaOiSc: numero(av.cercaOiSc),
        avCercaOdCc: numero(av.cercaOdCc),
        avCercaOiCc: numero(av.cercaOiCc),
        objOdEsfera: numero(obj.odEsfera),
        objOdCilindro: numero(obj.odCilindro),
        objOdEje: numero(obj.odEje),
        objOiEsfera: numero(obj.oiEsfera),
        objOiCilindro: numero(obj.oiCilindro),
        objOiEje: numero(obj.oiEje),
        pioOd: numero(pio.od),
        pioOi: numero(pio.oi),
        diagnosticoCie10: cie10 || null,
        diagnosticoTexto: diagnostico.trim() || null,
        plan: plan.trim() || null,
        derivado,
        motivoDerivacion: derivado ? motivoDerivacion.trim() : null,
      })
      if (onGuardada) {
        onGuardada(creada)
      }
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'No se pudo guardar la ficha.')
    } finally {
      setGuardando(false)
    }
  }

  const campoAv = (clave: keyof typeof av, etiqueta: string) => (
    <label className="grid gap-1 text-xs">
      <span className="font-medium text-slate-600">{etiqueta}</span>
      <input
        className="campo text-sm"
        inputMode="decimal"
        value={av[clave]}
        onChange={(evento) => setAv((previo) => ({ ...previo, [clave]: evento.target.value }))}
        placeholder="1.0"
      />
    </label>
  )

  return (
    <div className="grid gap-5">
      <p className="text-sm text-slate-500">
        Paciente: <span className="font-semibold text-slate-800">{clienteNombre}</span>
      </p>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold text-slate-700">Motivo y antecedentes</h3>
        <label className="grid gap-1 text-sm" htmlFor="atencion-motivo">
          <span className="font-medium text-slate-600">Motivo de consulta</span>
          <input
            id="atencion-motivo"
            className="campo"
            value={motivo}
            onChange={(evento) => setMotivo(evento.target.value)}
            placeholder="Control anual, visión borrosa de lejos…"
          />
        </label>
        <label className="grid gap-1 text-sm" htmlFor="atencion-antecedentes">
          <span className="font-medium text-slate-600">Antecedentes</span>
          <textarea
            id="atencion-antecedentes"
            className="campo min-h-[70px]"
            value={antecedentes}
            onChange={(evento) => setAntecedentes(evento.target.value)}
            placeholder="Uso previo de lentes, cirugías, alergias, medicamentos…"
          />
        </label>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={usaLentes} onChange={(e) => setUsaLentes(e.target.checked)} />
            <span className="text-slate-700">Usa lentes</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={cirugia} onChange={(e) => setCirugia(e.target.checked)} />
            <span className="text-slate-700">Cirugía refractiva</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={diabetes} onChange={(e) => setDiabetes(e.target.checked)} />
            <span className="text-slate-700">Diabetes</span>
          </label>
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold text-slate-700">Agudeza visual (decimal)</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2 rounded-lg border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Lejos</p>
            <div className="grid grid-cols-2 gap-2">
              {campoAv('lejosOdSc', 'OD sin corrección')}
              {campoAv('lejosOiSc', 'OI sin corrección')}
              {campoAv('lejosOdCc', 'OD con corrección')}
              {campoAv('lejosOiCc', 'OI con corrección')}
            </div>
          </div>
          <div className="grid gap-2 rounded-lg border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cerca</p>
            <div className="grid grid-cols-2 gap-2">
              {campoAv('cercaOdSc', 'OD sin corrección')}
              {campoAv('cercaOiSc', 'OI sin corrección')}
              {campoAv('cercaOdCc', 'OD con corrección')}
              {campoAv('cercaOiCc', 'OI con corrección')}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold text-slate-700">Refracción objetiva</h3>
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-16 px-2 py-2"></th>
                <th className="px-2 py-2">Esfera</th>
                <th className="px-2 py-2">Cilindro</th>
                <th className="px-2 py-2">Eje</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th className="px-2 py-1 text-left font-semibold text-slate-700">OD</th>
                <td className="px-1 py-1">
                  <input className="campo min-w-0 text-sm" inputMode="decimal" value={obj.odEsfera}
                    onChange={(e) => setObj((p) => ({ ...p, odEsfera: e.target.value }))} placeholder="-2.25" />
                </td>
                <td className="px-1 py-1">
                  <input className="campo min-w-0 text-sm" inputMode="decimal" value={obj.odCilindro}
                    onChange={(e) => setObj((p) => ({ ...p, odCilindro: e.target.value }))} placeholder="-0.50" />
                </td>
                <td className="px-1 py-1">
                  <input className="campo min-w-0 text-sm" inputMode="numeric" value={obj.odEje}
                    onChange={(e) => setObj((p) => ({ ...p, odEje: e.target.value }))} placeholder="175" />
                </td>
              </tr>
              <tr>
                <th className="px-2 py-1 text-left font-semibold text-slate-700">OI</th>
                <td className="px-1 py-1">
                  <input className="campo min-w-0 text-sm" inputMode="decimal" value={obj.oiEsfera}
                    onChange={(e) => setObj((p) => ({ ...p, oiEsfera: e.target.value }))} placeholder="-2.00" />
                </td>
                <td className="px-1 py-1">
                  <input className="campo min-w-0 text-sm" inputMode="decimal" value={obj.oiCilindro}
                    onChange={(e) => setObj((p) => ({ ...p, oiCilindro: e.target.value }))} placeholder="-0.75" />
                </td>
                <td className="px-1 py-1">
                  <input className="campo min-w-0 text-sm" inputMode="numeric" value={obj.oiEje}
                    onChange={(e) => setObj((p) => ({ ...p, oiEje: e.target.value }))} placeholder="10" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold text-slate-700">Presión intraocular (mmHg)</h3>
        <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
          <label className="grid gap-1 text-xs">
            <span className="font-medium text-slate-600">OD</span>
            <input className="campo text-sm" inputMode="decimal" value={pio.od}
              onChange={(e) => setPio((p) => ({ ...p, od: e.target.value }))} placeholder="14.5" />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="font-medium text-slate-600">OI</span>
            <input className="campo text-sm" inputMode="decimal" value={pio.oi}
              onChange={(e) => setPio((p) => ({ ...p, oi: e.target.value }))} placeholder="15.0" />
          </label>
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold text-slate-700">Diagnóstico y plan</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm" htmlFor="atencion-diagnostico">
            <span className="font-medium text-slate-600">Impresión diagnóstica (CIE-10)</span>
            <select id="atencion-diagnostico" className="campo" value={cie10} onChange={(e) => setCie10(e.target.value)}>
              <option value="">Sin diagnóstico</option>
              {CIE10.map((item) => (
                <option key={item.codigo} value={item.codigo}>
                  {item.codigo} — {item.texto}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm" htmlFor="atencion-diagnostico-detalle">
            <span className="font-medium text-slate-600">Detalle</span>
            <input id="atencion-diagnostico-detalle" className="campo" value={diagnostico}
              onChange={(e) => setDiagnostico(e.target.value)} placeholder="Miopía con astigmatismo" />
          </label>
        </div>
        <label className="grid gap-1 text-sm" htmlFor="atencion-plan">
          <span className="font-medium text-slate-600">Plan</span>
          <textarea id="atencion-plan" className="campo min-h-[70px]" value={plan}
            onChange={(e) => setPlan(e.target.value)}
            placeholder="Se prescribe lentes monofocales. Control en 12 meses." />
        </label>
      </section>

      <section className="grid gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={derivado} onChange={(e) => setDerivado(e.target.checked)} />
          <span className="font-medium text-amber-900">Derivar al oftalmólogo</span>
        </label>
        {derivado ? (
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-amber-900">Motivo de la derivación</span>
            <input className="campo" value={motivoDerivacion}
              onChange={(e) => setMotivoDerivacion(e.target.value)}
              placeholder="Sospecha de catarata, requiere evaluación oftalmológica" />
          </label>
        ) : null}
      </section>

      {error ? (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : null}

      <div className="flex justify-end gap-2">
        <button type="button" className="boton-secundario" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
        <button type="button" className="boton-primario" onClick={enviar} disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar ficha'}
        </button>
      </div>
    </div>
  )
}

export default FichaClinicaForm
