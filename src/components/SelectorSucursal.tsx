import { useCallback, useEffect, useId, useState } from 'react'
import { useSesion } from '../lib/SesionContexto'
import { listarSucursales } from '../services/apiSucursales'
import type { Sucursal } from '../lib/tipos'

/**
 * Selector de sucursal activa para el administrador de optica y el master.
 *
 * <p>Al cambiar se emite un token nuevo y se recarga la aplicacion: el stock,
 * la caja y los correlativos son por sucursal, asi que todas las pantallas
 * deben volver a consultar.
 *
 * <p>El vendedor y el tecnologo no lo ven: operan siempre en la sucursal que
 * el administrador les asigno.
 */
const SelectorSucursal = () => {
  const { sesion, seleccionarSucursal } = useSesion()
  const idSelector = useId()
  const [sucursales, setSucursales] = useState<Sucursal[]>([])
  const [cambiando, setCambiando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const puedeElegir =
    sesion?.rol === 'ADMIN_OPTICA' || sesion?.rol === 'MASTER'
  const opticaId = sesion?.opticaId ?? null

  const cargar = useCallback(() => {
    if (opticaId == null) return
    listarSucursales(opticaId, true)
      .then(setSucursales)
      .catch(() => setError('No fue posible cargar las sucursales'))
  }, [opticaId])

  useEffect(() => {
    if (puedeElegir) cargar()
  }, [puedeElegir, cargar])

  // Con una sola sucursal no hay nada que elegir.
  if (!puedeElegir || sucursales.length < 2) return null

  const cambiar = async (valor: string) => {
    const sucursalId = Number(valor)
    if (!sucursalId || sucursalId === sesion?.sucursalId) return
    setCambiando(true)
    setError(null)
    try {
      await seleccionarSucursal(sucursalId)
      window.location.assign('/meson')
    } catch {
      setError('No fue posible cambiar de sucursal')
      setCambiando(false)
    }
  }

  return (
    <div className="min-w-0">
      <label
        htmlFor={idSelector}
        className="block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"
      >
        Sucursal
      </label>
      <select
        id={idSelector}
        className="w-full cursor-pointer truncate rounded-md border-0 bg-transparent p-0 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-brand-500"
        value={sesion?.sucursalId ?? ''}
        onChange={(evento) => void cambiar(evento.target.value)}
        disabled={cambiando}
      >
        {sesion?.sucursalId == null && <option value="">Elegir sucursal…</option>}
        {sucursales.map((sucursal) => (
          <option key={sucursal.id} value={sucursal.id}>
            {sucursal.nombre}
            {sucursal.esMatriz ? ' (matriz)' : ''}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  )
}

export default SelectorSucursal
