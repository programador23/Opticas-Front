import { useEffect } from 'react'

type Atajo = {
  /** Tecla en minusculas, por ejemplo 'n' o 'enter'. */
  tecla: string
  ctrl?: boolean
  shift?: boolean
  /** Se ignora cuando el foco esta en un campo de texto. */
  permitirEnCampos?: boolean
  accion: () => void
}

const esCampoDeTexto = (objetivo: EventTarget | null) => {
  if (!(objetivo instanceof HTMLElement)) return false
  const etiqueta = objetivo.tagName
  return (
    etiqueta === 'INPUT' ||
    etiqueta === 'TEXTAREA' ||
    etiqueta === 'SELECT' ||
    objetivo.isContentEditable
  )
}

/**
 * Atajos de teclado de la pagina. Por defecto no se disparan mientras el
 * usuario escribe, para no romper la entrada de datos.
 */
export const useAtajos = (atajos: Atajo[]) => {
  useEffect(() => {
    const manejar = (evento: KeyboardEvent) => {
      for (const atajo of atajos) {
        if (evento.key.toLowerCase() !== atajo.tecla) continue
        if (Boolean(atajo.ctrl) !== (evento.ctrlKey || evento.metaKey)) continue
        if (Boolean(atajo.shift) !== evento.shiftKey) continue
        if (!atajo.permitirEnCampos && esCampoDeTexto(evento.target)) continue
        evento.preventDefault()
        atajo.accion()
        return
      }
    }
    window.addEventListener('keydown', manejar)
    return () => window.removeEventListener('keydown', manejar)
  }, [atajos])
}
