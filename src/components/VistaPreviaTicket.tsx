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

/** Ancho de impresión del ticket, en milímetros. */
const ANCHO_IMPRESION_MM = 72

/**
 * Vista previa del ticket tal como sale por la térmica.
 *
 * <p>La imagen la arma el backend con los datos reales del emisor y datos de
 * ejemplo de la venta. No emite nada ni consume folios: sirve para revisar el
 * encabezado, el pie y el tamaño del timbre antes de la primera boleta.
 *
 * <p>Se muestra a tamaño real, con la opción de ampliarla. Mostrarla siempre
 * ampliada con el `width` de CSS no mejoraba nada: el navegador agrandaba una
 * imagen compuesta con los puntos del cabezal, así que el texto salía igual de
 * dentado, solo que más grande. La nitidez real viene de que el backend dibuje
 * la vista previa a mayor resolución y con el texto suavizado.
 */
const VistaPreviaTicket = () => {
  const [tipo, setTipo] = useState<Tipo>('boleta')
  const [imagen, setImagen] = useState<string | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [cargando, setCargando] = useState(true)
  const [ampliada, setAmpliada] = useState(false)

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
        <div className="rounded-xl border border-slate-200 bg-slate-100 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              {ampliada ? 'Ampliada para revisar el detalle' : 'Tamaño real de impresión'}
            </p>
            <button
              type="button"
              onClick={() => setAmpliada((valor) => !valor)}
              disabled={cargando || !imagen}
              className="text-xs font-semibold text-brand-700 hover:underline disabled:text-slate-400"
            >
              {ampliada ? 'Ver tamaño real' : 'Ampliar'}
            </button>
          </div>
          <div className="flex justify-center">
            {cargando || !imagen ? (
              <p className="py-16 text-xs text-slate-500">Generando vista previa…</p>
            ) : (
              <img
                src={imagen}
                alt={`Vista previa de ${activo.nombre.toLowerCase()}`}
                className="rounded border border-slate-300 bg-white shadow-sm"
                // A tamaño real se declara el ancho en milímetros: el navegador
                // respeta el tamaño físico del papel. Al ampliar se ajusta al
                // ancho disponible, porque un múltiplo fijo en mm se sale de la
                // tarjeta en pantallas angostas.
                style={ampliada ? { width: '100%' } : { width: `${ANCHO_IMPRESION_MM}mm` }}
              />
            )}
          </div>
        </div>
      )}

      <p className="mt-3 text-xs text-slate-400">
        Se muestra a tamaño real de impresión. Impreso mide 72 mm de ancho, con el timbre a su
        tamaño legal de al menos 2 × 4,5 cm.
      </p>
    </section>
  )
}

export default VistaPreviaTicket