import { useMemo, useState } from 'react'
import type { Receta, RecetaSolicitud, TipoUso } from '../lib/tipos'
import { formatearRut, formatoFecha } from '../lib/formato'
import {
  aNumero,
  avisoDpTotal,
  cilindroTieneValor,
  formatearDioptria,
  formatearMedida,
  validarReceta,
} from '../lib/receta'
import type { ValoresOjo } from '../lib/receta'
import { IconoBasura } from './Iconos'

const TIPOS_USO: TipoUso[] = ['LEJOS', 'CERCA', 'BIFOCAL', 'MULTIFOCAL', 'CONTACTO']

interface Props {
  clienteId: number
  recetaExistente: Receta | null
  recetasDisponibles: Receta[]
  onCambiar: (receta: Receta | null) => void
  onRecetaNueva: (receta: RecetaSolicitud | null) => void
  recetaNueva: RecetaSolicitud | null
}

type Campo = keyof ValoresOjo

interface Columna {
  campo: Campo
  titulo: string
  sufijo?: string
  soloEntero?: boolean
}

const COLUMNAS: Columna[] = [
  { campo: 'esfera', titulo: 'Esfera', sufijo: 'D' },
  { campo: 'cilindro', titulo: 'Cilindro', sufijo: 'D' },
  { campo: 'eje', titulo: 'Eje', sufijo: '°', soloEntero: true },
  { campo: 'adicion', titulo: 'Adición', sufijo: 'D' },
  { campo: 'dp', titulo: 'DP', sufijo: 'mm' },
  { campo: 'altura', titulo: 'Altura', sufijo: 'mm' },
]

const ETIQUETAS: Record<Campo, string> = {
  esfera: 'la esfera',
  cilindro: 'el cilindro',
  eje: 'el eje',
  adicion: 'la adición',
  dp: 'la DP',
  altura: 'la altura',
}

const CAMPOS = {
  OD: {
    esfera: 'odEsfera',
    cilindro: 'odCilindro',
    eje: 'odEje',
    adicion: 'odAdicion',
    dp: 'odDp',
    altura: 'odAltura',
  },
  OI: {
    esfera: 'oiEsfera',
    cilindro: 'oiCilindro',
    eje: 'oiEje',
    adicion: 'oiAdicion',
    dp: 'oiDp',
    altura: 'oiAltura',
  },
} as const satisfies Record<'OD' | 'OI', Record<Campo, keyof RecetaSolicitud>>

const esDioptria = (campo: Campo) => campo === 'esfera' || campo === 'cilindro' || campo === 'adicion'

const RecetaForm = ({
  clienteId,
  recetaExistente,
  recetasDisponibles,
  onCambiar,
  onRecetaNueva,
  recetaNueva,
}: Props) => {
  const [modoNueva, setModoNueva] = useState(false)
  const [enfocado, setEnfocado] = useState<string | null>(null)
  /**
   * Texto crudo por celda mientras se escribe. Sin esto, al teclear "-" el
   * parser devuelve null y el input se re-renderiza vacio, borrando el signo.
   */
  const [textos, setTextos] = useState<Record<string, string>>({})

  const nueva = recetaNueva ?? {
    clienteId,
    fechaEmision: new Date().toISOString().slice(0, 10),
    profesionalNombre: '',
    profesionalRut: '',
    tipoUso: 'LEJOS' as TipoUso,
  }

  const actualizar = (cambios: Partial<RecetaSolicitud>) => {
    onRecetaNueva({ ...nueva, ...cambios, clienteId })
  }

  const valores = useMemo(
    () => ({
      od: {
        esfera: nueva.odEsfera ?? null,
        cilindro: nueva.odCilindro ?? null,
        eje: nueva.odEje ?? null,
        adicion: nueva.odAdicion ?? null,
        dp: nueva.odDp ?? null,
        altura: nueva.odAltura ?? null,
      },
      oi: {
        esfera: nueva.oiEsfera ?? null,
        cilindro: nueva.oiCilindro ?? null,
        eje: nueva.oiEje ?? null,
        adicion: nueva.oiAdicion ?? null,
        dp: nueva.oiDp ?? null,
        altura: nueva.oiAltura ?? null,
      },
    }),
    [nueva],
  )

  const errores = useMemo(() => validarReceta(valores), [valores])
  const avisoDp = useMemo(() => avisoDpTotal(valores), [valores])

  if (recetaExistente) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-emerald-900">
              Receta {recetaExistente.folioLibro ? `folio ${recetaExistente.folioLibro}` : 'sin folio'} ·{' '}
              {recetaExistente.tipoUso}
            </p>
            <p className="text-xs text-emerald-700">
              {recetaExistente.profesionalNombre} · emisión {formatoFecha(recetaExistente.fechaEmision)}
            </p>
            <p className="mt-1 font-mono text-xs text-emerald-800">
              OD {formatearDioptria(recetaExistente.odEsfera) || '—'} /{' '}
              {formatearDioptria(recetaExistente.odCilindro) || '—'} × {recetaExistente.odEje ?? '—'} · OI{' '}
              {formatearDioptria(recetaExistente.oiEsfera) || '—'} /{' '}
              {formatearDioptria(recetaExistente.oiCilindro) || '—'} × {recetaExistente.oiEje ?? '—'}
            </p>
          </div>
          <button type="button" className="boton-secundario" onClick={() => onCambiar(null)}>
            <IconoBasura className="h-4 w-4" />
            Quitar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-3">
      {recetasDisponibles.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Recetas vigentes del paciente
          </p>
          <div className="grid gap-1">
            {recetasDisponibles.map((receta) => (
              <button
                key={receta.id}
                type="button"
                className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-sm hover:bg-brand-50"
                onClick={() => {
                  onCambiar(receta)
                  onRecetaNueva(null)
                  setModoNueva(false)
                }}
              >
                <span className="font-semibold text-slate-800">
                  Folio {receta.folioLibro} · {receta.tipoUso}
                </span>
                <span className="text-xs text-slate-500">{formatoFecha(receta.fechaEmision)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {!modoNueva ? (
        <button
          type="button"
          className="boton-secundario justify-self-start"
          onClick={() => setModoNueva(true)}
        >
          + Ingresar receta nueva
        </button>
      ) : (
        <div className="grid gap-3 rounded-lg border border-brand-200 bg-brand-50 p-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="etiqueta">Fecha emisión</label>
              <input
                type="date"
                className="campo"
                value={nueva.fechaEmision}
                onChange={(evento) => actualizar({ fechaEmision: evento.target.value })}
              />
            </div>
            <div>
              <label className="etiqueta">Profesional emisor</label>
              <input
                className="campo"
                value={nueva.profesionalNombre}
                onChange={(evento) => actualizar({ profesionalNombre: evento.target.value })}
                placeholder="Dr. Nombre Apellido"
              />
            </div>
            <div>
              <label className="etiqueta">RUT profesional</label>
              <input
                className="campo"
                value={nueva.profesionalRut ?? ''}
                onChange={(evento) => actualizar({ profesionalRut: formatearRut(evento.target.value) })}
                placeholder="11111111-1"
              />
            </div>
          </div>

          <div>
            <label className="etiqueta">Tipo de uso</label>
            <select
              className="campo"
              value={nueva.tipoUso}
              onChange={(evento) => actualizar({ tipoUso: evento.target.value as TipoUso })}
            >
              {TIPOS_USO.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-slate-500">
                  <th className="w-12 px-1 py-1 text-left">Ojo</th>
                  {COLUMNAS.map((columna) => (
                    <th key={columna.campo} className="px-1 py-1">
                      {columna.titulo}
                      {columna.sufijo && (
                        <span className="ml-0.5 font-normal normal-case text-slate-400">
                          ({columna.sufijo})
                        </span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(['OD', 'OI'] as const).map((ojo) => (
                  <tr key={ojo}>
                    <td className="px-1 py-1 font-semibold text-slate-700">{ojo}</td>
                    {COLUMNAS.map((columna) => {
                      const campo = CAMPOS[ojo][columna.campo]
                      const clave = `${ojo}-${columna.campo}`
                      const valorActual = nueva[campo] as number | null | undefined
                      const cilindro = ojo === 'OD' ? nueva.odCilindro : nueva.oiCilindro
                      const ejeDeshabilitado =
                        columna.campo === 'eje' && !cilindroTieneValor(cilindro ?? null)
                      const textoError = `${ojo}: ${ETIQUETAS[columna.campo]}`
                      const tieneError = errores.some((error) => error.startsWith(textoError))
                      const textoCrudo = textos[clave]
                      const textoMostrado =
                        enfocado === clave
                          ? (textoCrudo ?? String(valorActual ?? ''))
                          : esDioptria(columna.campo)
                            ? formatearDioptria(valorActual ?? null)
                            : columna.campo === 'eje'
                              ? String(valorActual ?? '')
                              : formatearMedida(valorActual ?? null)

                      return (
                        <td key={campo} className="px-1 py-1">
                          <input
                            className={`campo min-w-0 px-2 py-1 text-center ${
                              tieneError ? 'border-rose-400 bg-rose-50' : ''
                            }`}
                            inputMode={columna.soloEntero ? 'numeric' : 'decimal'}
                            disabled={ejeDeshabilitado}
                            placeholder={ejeDeshabilitado ? '—' : ''}
                            value={textoMostrado}
                            onFocus={() => {
                              setEnfocado(clave)
                              setTextos((previos) => ({
                                ...previos,
                                [clave]: String(valorActual ?? ''),
                              }))
                            }}
                            onBlur={() => {
                              setEnfocado(null)
                              setTextos((previos) => {
                                const siguiente = { ...previos }
                                delete siguiente[clave]
                                return siguiente
                              })
                            }}
                            onChange={(evento) => {
                              const texto = evento.target.value
                              setTextos((previos) => ({ ...previos, [clave]: texto }))
                              const numero = aNumero(texto)
                              const normalizado =
                                columna.soloEntero && numero !== null ? Math.trunc(numero) : numero
                              const cambios: Partial<RecetaSolicitud> = { [campo]: normalizado }
                              if (columna.campo === 'cilindro' && !cilindroTieneValor(normalizado)) {
                                const campoeje = CAMPOS[ojo].eje
                                Object.assign(cambios, { [campoeje]: null })
                                setTextos((previos) => {
                                  const siguiente = { ...previos }
                                  delete siguiente[`${ojo}-eje`]
                                  return siguiente
                                })
                              }
                              actualizar(cambios)
                            }}
                          />
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-slate-500">
            Esfera, cilindro y adición en pasos de 0.25 D (aceptan signo +/−). Eje entero 0–180,
            obligatorio solo con cilindro. DP y altura en pasos de 0.5 mm: ingrese la DP{' '}
            <strong>nasopupilar</strong> (mitad de la distancia total).
          </p>

          {avisoDp && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {avisoDp}
            </p>
          )}

          {errores.length > 0 && (
            <ul className="grid gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {errores.map((error) => (
                <li key={error}>• {error}</li>
              ))}
            </ul>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => {
                setModoNueva(false)
                onRecetaNueva(null)
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default RecetaForm
