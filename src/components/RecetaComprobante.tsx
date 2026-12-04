import { formatoFecha } from '../lib/formato'
import type { Receta } from '../lib/tipos'

/**
 * Comprobante imprimible del Libro de Recetas MINSAL. Se usa tanto en el
 * libro completo como en la vista del tecnologo.
 */
const RecetaComprobante = ({ receta }: { receta: Receta }) => (
  <div className="comprobante rounded-xl border border-slate-300 bg-white p-6">
    <div className="text-center">
      <h3 className="text-base font-bold uppercase tracking-wide">Libro de Recetas</h3>
      <p className="text-xs text-slate-500">D.S. N° 4 de 1985 — MINSAL</p>
      <p className="mt-1 text-2xl font-bold">Folio {receta.folioLibro ?? '—'}</p>
    </div>
    <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
      <div>
        <dt className="text-xs uppercase text-slate-500">Paciente</dt>
        <dd className="font-semibold">{receta.clienteNombre}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">RUT</dt>
        <dd className="font-semibold">{receta.clienteRut}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Emisión</dt>
        <dd>{formatoFecha(receta.fechaEmision)}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Despacho</dt>
        <dd>{formatoFecha(receta.fechaDespacho)}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Profesional</dt>
        <dd>{receta.profesionalNombre}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Tipo de uso</dt>
        <dd>{receta.tipoUso}</dd>
      </div>
    </dl>

    <table className="mt-4 w-full border-collapse text-center text-sm">
      <thead>
        <tr className="bg-slate-100 text-xs uppercase text-slate-600">
          <th className="border border-slate-300 px-1 py-1" />
          <th className="border border-slate-300 px-1 py-1">Esfera</th>
          <th className="border border-slate-300 px-1 py-1">Cilindro</th>
          <th className="border border-slate-300 px-1 py-1">Eje</th>
          <th className="border border-slate-300 px-1 py-1">Adición</th>
          <th className="border border-slate-300 px-1 py-1">DP</th>
          <th className="border border-slate-300 px-1 py-1">Altura</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th className="border border-slate-300 px-1 py-1 text-left">OD</th>
          <td className="border border-slate-300 px-1 py-1">{receta.odEsfera ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odCilindro ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odEje ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odAdicion ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odDp ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odAltura ?? '—'}</td>
        </tr>
        <tr>
          <th className="border border-slate-300 px-1 py-1 text-left">OI</th>
          <td className="border border-slate-300 px-1 py-1">{receta.oiEsfera ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiCilindro ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiEje ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiAdicion ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiDp ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiAltura ?? '—'}</td>
        </tr>
      </tbody>
    </table>

    <p className="mt-4 text-center text-xs text-slate-500">
      Estado: {receta.estado}
      {receta.motivoAnulacion ? ` — Motivo: ${receta.motivoAnulacion}` : ''}
    </p>
  </div>
)

export default RecetaComprobante
