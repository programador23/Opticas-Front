import { useEffect, useRef, useState } from 'react'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

/** Permite ocultar el separador cuando Google no esta configurado. */
export const googleConfigurado = CLIENT_ID.length > 0

interface CredencialGoogle {
  credential: string
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string
            callback: (respuesta: CredencialGoogle) => void
          }) => void
          renderButton: (elemento: HTMLElement, opciones: Record<string, unknown>) => void
        }
      }
    }
  }
}

const cargarScript = () =>
  new Promise<void>((resolver, rechazar) => {
    if (window.google?.accounts?.id) {
      resolver()
      return
    }
    const existente = document.querySelector<HTMLScriptElement>('script[data-google-identity]')
    if (existente) {
      existente.addEventListener('load', () => resolver())
      existente.addEventListener('error', () => rechazar(new Error('No se pudo cargar Google')))
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.dataset.googleIdentity = 'true'
    script.onload = () => resolver()
    script.onerror = () => rechazar(new Error('No se pudo cargar Google'))
    document.head.appendChild(script)
  })

/**
 * Boton oficial de Google Sign-In. Se oculta si no hay VITE_GOOGLE_CLIENT_ID
 * configurado, para que el login siga funcionando solo con contrasena.
 */
const BotonGoogle = ({
  onCredencial,
  texto = 'continue_with',
}: {
  onCredencial: (idToken: string) => void
  texto?: 'continue_with' | 'signin_with' | 'signup_with'
}) => {
  const contenedor = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)
  const [listo, setListo] = useState(false)

  useEffect(() => {
    if (!CLIENT_ID) return
    let vigente = true
    cargarScript()
      .then(() => {
        if (!vigente || !window.google || !contenedor.current) return
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (respuesta) => onCredencial(respuesta.credential),
        })
        window.google.accounts.id.renderButton(contenedor.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: texto,
          shape: 'rectangular',
          logo_alignment: 'left',
          width: contenedor.current.clientWidth || 320,
        })
        setListo(true)
      })
      .catch(() => vigente && setError(true))
    return () => {
      vigente = false
    }
  }, [onCredencial, texto])

  if (!CLIENT_ID || error) return null

  return (
    <div className="grid gap-2">
      <div ref={contenedor} className="flex justify-center" />
      {!listo && (
        <p className="text-center text-xs text-slate-400">Cargando Google…</p>
      )}
    </div>
  )
}

export default BotonGoogle
