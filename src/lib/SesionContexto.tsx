import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Sesion } from '../lib/tipos'
import { aplicarColorMarca } from '../lib/paleta'
import { autenticar, autenticarConGoogle, cambiarOptica, sesionActual } from '../services/apiClientes'
import { cambiarSucursal } from '../services/apiSucursales'
import { guardarSesion, leerSesion, leerToken, limpiarSesion } from '../services/sesion'

interface ContextoSesionValor {
  sesion: Sesion | null
  autenticado: boolean
  esMaster: boolean
  iniciar: (email: string, password: string) => Promise<void>
  iniciarConGoogle: (idToken: string) => Promise<void>
  seleccionarOptica: (opticaId: number) => Promise<void>
  seleccionarSucursal: (sucursalId: number) => Promise<void>
  refrescar: () => Promise<void>
  cerrar: () => void
}

const ContextoSesion = createContext<ContextoSesionValor | null>(null)

export const ProveedorSesion = ({ children }: { children: ReactNode }) => {
  const [sesion, setSesion] = useState<Sesion | null>(() => {
    const guardada = leerSesion()
    return guardada ? (guardada as Sesion) : null
  })

  // La paleta se aplica antes del primer render para evitar un parpadeo con
  // el color por defecto al recargar la pagina.
  useEffect(() => {
    aplicarColorMarca(sesion?.opticaColor)
  }, [sesion?.opticaColor])

  const iniciar = useCallback(async (email: string, password: string) => {
    const respuesta = await autenticar(email, password)
    if (!respuesta?.token || !respuesta.sesion) {
      throw new Error('La respuesta del servidor no es válida. Intente nuevamente.')
    }
    guardarSesion(respuesta.token, respuesta.sesion)
    setSesion(respuesta.sesion)
  }, [])

  const iniciarConGoogle = useCallback(async (idToken: string) => {
    const respuesta = await autenticarConGoogle(idToken)
    if (!respuesta?.token || !respuesta.sesion) {
      throw new Error('La respuesta del servidor no es v?lida. Intente nuevamente.')
    }
    guardarSesion(respuesta.token, respuesta.sesion)
    setSesion(respuesta.sesion)
  }, [])

  const seleccionarOptica = useCallback(async (opticaId: number) => {
    const respuesta = await cambiarOptica(opticaId)
    if (!respuesta?.token || !respuesta.sesion) {
      throw new Error('La respuesta del servidor no es válida. Intente nuevamente.')
    }
    guardarSesion(respuesta.token, respuesta.sesion)
    setSesion(respuesta.sesion)
  }, [])

  const seleccionarSucursal = useCallback(async (sucursalId: number) => {
    const respuesta = await cambiarSucursal(sucursalId)
    if (!respuesta?.token || !respuesta.sesion) {
      throw new Error('La respuesta del servidor no es válida. Intente nuevamente.')
    }
    guardarSesion(respuesta.token, respuesta.sesion)
    setSesion(respuesta.sesion)
  }, [])

  const cerrar = useCallback(() => {
    limpiarSesion()
    setSesion(null)
  }, [])

  /**
   * Vuelve a leer la sesion del servidor. El profesional de agenda del usuario
   * puede cambiar sin que el token caduque (el administrador lo vincula o lo
   * desvincula), y las rutas clinicas dependen de ese dato.
   */
  const refrescar = useCallback(async () => {
    const token = leerToken()
    if (!token) return
    try {
      const actual = await sesionActual()
      setSesion((previa) => {
        if (!previa) return previa
        const siguiente = { ...previa, ...actual }
        guardarSesion(token, siguiente)
        return siguiente
      })
    } catch {
      // Si el token ya no sirve, el cliente HTTP cierra la sesion.
    }
  }, [])

  useEffect(() => {
    void refrescar()
  }, [refrescar])

  const valor = useMemo<ContextoSesionValor>(
    () => ({
      sesion,
      autenticado: sesion !== null,
      esMaster: sesion?.rol === 'MASTER',
      iniciar,
      iniciarConGoogle,
      seleccionarOptica,
      seleccionarSucursal,
      refrescar,
      cerrar,
    }),
    [sesion, iniciar, iniciarConGoogle, seleccionarOptica, seleccionarSucursal, refrescar, cerrar],
  )

  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>
}

export const useSesion = (): ContextoSesionValor => {
  const contexto = useContext(ContextoSesion)
  if (!contexto) {
    throw new Error('useSesion debe usarse dentro de ProveedorSesion')
  }
  return contexto
}
