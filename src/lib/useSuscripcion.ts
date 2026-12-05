import { useEffect, useState } from 'react'
import { useSesion } from './SesionContexto'
import { obtenerSuscripcion } from '../services/apiSuscripciones'
import type { Suscripcion } from './tipos'

/**
 * Suscripcion de la optica activa. Se pide solo cuando hay una optica
 * seleccionada: el master sin optica no tiene suscripcion propia.
 */
export const useSuscripcion = () => {
  const { sesion } = useSesion()
  const opticaId = sesion?.opticaId ?? null
  const [suscripcion, setSuscripcion] = useState<Suscripcion | null>(null)
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (!opticaId) {
      setSuscripcion(null)
      return
    }
    let vigente = true
    setCargando(true)
    obtenerSuscripcion()
      .then((resultado) => {
        if (vigente) setSuscripcion(resultado)
      })
      .catch(() => {
        if (vigente) setSuscripcion(null)
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [opticaId])

  return { suscripcion, cargando }
}
