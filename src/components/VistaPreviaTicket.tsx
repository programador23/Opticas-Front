import { useCallback, useEffect, useState } from 'react'
import { MensajeError } from './Comunes'
import { vistaPreviaTicket } from '../services/apiDte'

/** Las dos representaciones que puede ver el usuario. */
type Tipo = 'boleta' | 'comprobante'

const TIPOS: { clave: Tipo; nombre: string; detalle: string }[] = [
  {
    clave: 'boleta',
    nombre: 'Boleta electrónica',
    detalle: 'Con timbre del SII, folio y desglose de IVA.',
  },
  {
    clave: 'comprobante',
    nombre: 'Comprobante no fiscal',
    detalle: 'Respaldo interno de la venta, sin validez tributaria.',
  },
]

/**
 * Vista previa del ticket tal como sale por la térmica.
 *
 * <p>La imagen la arma el backend con los datos reales del emisor y datos de
 * ejemplo de la venta. No emite nada ni consume folios: sirve para revisar el
 * encabezado, el pie y el tamaño del timbre antes de la primera boleta.
 *
 * <p>Se muestra más grande que su tamaño de impresión porque en pantalla un
 * ticket de 72 mm es ilegible. La proporción se mantiene, así que lo que se ve
 * es lo que sale, solo que ampliado.
 */
const VistaPreviaTicket = () => {
  const [tipo, setTipo] = useState<Tipo>('boleta')
  const [imagen, setImagen] = useState<string | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    // La URL anterior se revoca al reemplazarla: cada preview es un blob en
    // memoria y acumularlos fugaría memoria mientras se cambia de pestaña.
    setImagen((anterior) => {
      if (anterior) URL.revokeObjectURL(anterior)
      return null
    })
    vistaPreviaTicket(tipo === 'boleta')
      .then(setImagen)
      .catch(setError)
      .finally(() => setCargando(false))
  }, [tipo])

  useEffect(cargar, [cargar])

  useEffect(
    () => () => {
      setImagen((actual) => {
        if (actual) URL.revokeObjectURL(actual)
        return null
      })
    },
    [],
  )

  const activo = TIPOS.find((item) => item.clave === tipo) ?? TIPOS[0]

  return (
    <section className="tarjeta rounded-2xl p-5">
      <h2 className="mb-1 text-base font-semibold text-slate-900">Vista previa del ticket</h2>
      <p className="mb-4 text-xs text-slate-500">
        Así queda impreso en la térmica de 80 mm. Se arma con los datos de tu óptica y una
        venta de ejemplo: no emite boletas ni consume folios.
      </p>

      <div role="tablist" aria-label="Tipo de documento" className="mb-4 flex gap-2">
        {TIPOS.map((item) => {
          const seleccionado = item.clave === tipo
          return (
            <button
              key={item.clave}
              type="button"
              role="tab"
              aria-selected={seleccionado}
              onClick={() => setTipo(item.clave)}
              className={`flex-1 rounded-xl border px-3 py-2 text-left transition-colors ${
                seleccionado
                  ? 'border-brand-700 bg-brand-50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <span
                className={`block text-sm font-semibold ${
                  seleccionado ? 'text-brand-800' : 'text-slate-800'
                }`}
              >
                {item.nombre}
              </span>
              <span className="mt-0.5 block text-xs text-slate-500">{item.detalle}</span>
            </button>
          )
        })}
      </div>

      {error != null && <MensajeError error={error} onReintentar={cargar} />}

      {error == null && (
        <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-100 p-4">
          {cargando || !imagen ? (
            <p className="py-16 text-xs text-slate-500">Generando vista previa…</p>
          ) : (
            <img
              src={imagen}
              alt={`Vista previa de ${activo.nombre.toLowerCase()}`}
              className="rounded border border-slate-300 bg-white shadow-sm"
              // Se muestra al doble del ancho de impresión: en pantalla un
              // ticket de 72 mm es demasiado chico para revisar el texto.
              style={{ width: '216px', imageRendering: 'pixelated' }}
            />
          )}
        </div>
      )}

      <p className="mt-3 text-xs text-slate-400">
        En pantalla se ve ampliado. Impreso mide 72 mm de ancho, con el timbre a su tamaño
        legal de al menos 2 × 4,5 cm.
      </p>
    </section>
  )
}

export default VistaPreviaTicket