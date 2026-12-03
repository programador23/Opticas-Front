import { useEffect, useState } from 'react'
import { disponibilidad } from '../services/apiAgenda'
import { hoyIso } from '../lib/formato'
import { MensajeError } from './Comunes'

interface Props {
  profesionalId: string
  fecha: string
  hora: string
  onChange: (hora: string) => void
  slug?: string
  version?: number
}

const HorasDisponibles = ({ profesionalId, fecha, hora, onChange, slug, version = 0 }: Props) => {
  const [horas, setHoras] = useState<string[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let vigente = true
    setHoras([])
    setError(null)
    if (!profesionalId || !fecha) {
      setCargando(false)
      return () => { vigente = false }
    }
    setCargando(true)
    disponibilidad(Number(profesionalId), fecha, slug)
      .then((resultado) => { if (vigente) setHoras(resultado) })
      .catch((ex: unknown) => { if (vigente) setError(ex) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [profesionalId, fecha, slug, version])

  return (
    <div>
      <label className="etiqueta" htmlFor="hora-disponible">Hora disponible</label>
      <select
        id="hora-disponible"
        className="campo"
        value={hora}
        onChange={(evento) => onChange(evento.target.value)}
        disabled={!profesionalId || !fecha || cargando || error != null}
      >
        <option value="">
          {cargando ? 'Consultando horas…' : 'Seleccione una hora'}
        </option>
        {horas.map((disponible) => (
          <option key={disponible} value={disponible}>{disponible}</option>
        ))}
      </select>
      {!cargando && !error && profesionalId && fecha && horas.length === 0 && (
        <p className="mt-1 text-sm text-slate-500">
          {fecha === hoyIso()
            ? 'Ya no quedan horas para hoy. Pruebe con otra fecha.'
            : 'No hay horas disponibles para esta fecha.'}
        </p>
      )}
      {error != null && <div className="mt-2"><MensajeError error={error} /></div>}
    </div>
  )
}

export default HorasDisponibles
