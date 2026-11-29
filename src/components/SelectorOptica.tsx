import { useCallback, useEffect, useId, useState } from 'react'
import { useSesion } from '../lib/SesionContexto'
import { listarOpticas } from '../services/apiClientes'
import type { Optica } from '../lib/tipos'

/**
 * Selector de optica activa para el administrador master. Al cambiar se
 * emite un token nuevo y se recarga la aplicacion para que todas las
 * pantallas vuelvan a consultar con el tenant elegido.
 */
const SelectorOptica = () => {
  const { sesion, esMaster, seleccionarOptica } = useSesion()
  const idSelector = useId()
  const [opticas, setOpticas] = useState<Optica[]>([])
  const [cambiando, setCambiando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(() => {
    listarOpticas()
      .then(setOpticas)
      .catch(() => setError('No fue posible cargar las ópticas'))
  }, [])

  useEffect(() => {
    if (esMaster) cargar()
  }, [esMaster, cargar])

  if (!esMaster) return null

  const cambiar = async (valor: string) => {
    const opticaId = Number(valor)
    if (!opticaId || opticaId === sesion?.opticaId) return
    setCambiando(true)
    setError(null)
    try {
      await seleccionarOptica(opticaId)
      window.location.assign('/meson')
    } catch {
      setError('No fue posible cambiar de óptica')
      setCambiando(false)
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <label className="etiqueta mb-0 hidden shrink-0 sm:block" htmlFor={idSelector}>
        Óptica
      </label>
      <select
        id={idSelector}
        className="campo max-w-[16rem] py-1.5 text-sm"
        value={sesion?.opticaId ?? ''}
        onChange={(evento) => void cambiar(evento.target.value)}
        disabled={cambiando}
        title={error ?? 'Cambiar de óptica'}
      >
        <option value="" disabled>
          {opticas.length === 0 ? 'Sin ópticas' : 'Seleccione una óptica'}
        </option>
        {opticas.map((optica) => (
          <option key={optica.id} value={optica.id}>
            {optica.nombre}
            {optica.activa ? '' : ' (inactiva)'}
          </option>
        ))}
      </select>
    </div>
  )
}

export default SelectorOptica
