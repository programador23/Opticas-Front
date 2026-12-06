import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { buscarGlobal, type ItemBusqueda } from '../services/apiBusqueda'
import { IconoBuscar } from './Iconos'

const ETIQUETA_TIPO: Record<ItemBusqueda['tipo'], string> = {
  CLIENTE: 'Cliente',
  ORDEN: 'Orden',
  RECETA: 'Receta',
}

/**
 * Panel de busqueda global. Se monta una sola vez en el Layout y se abre con
 * Ctrl+K o desde el boton del header, para que no existan dos paneles a la vez.
 */
const BuscadorGlobal = ({
  abierto,
  onCerrar,
}: {
  abierto: boolean
  onCerrar: () => void
}) => {
  const navegar = useNavigate()
  const [texto, setTexto] = useState('')
  const [resultados, setResultados] = useState<ItemBusqueda[]>([])
  const [buscando, setBuscando] = useState(false)
  const [resaltado, setResaltado] = useState(0)
  const entrada = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!abierto) return
    setTexto('')
    setResultados([])
    setResaltado(0)
    // El foco se aplica despues del montaje del panel.
    requestAnimationFrame(() => entrada.current?.focus())
  }, [abierto])

  useEffect(() => {
    const limpio = texto.trim()
    if (limpio.length < 2) {
      setResultados([])
      setBuscando(false)
      return
    }
    let vigente = true
    setBuscando(true)
    const temporizador = setTimeout(() => {
      buscarGlobal(limpio)
        .then((datos) => {
          if (!vigente) return
          setResultados([...datos.clientes, ...datos.ordenes, ...datos.recetas])
          setResaltado(0)
        })
        .catch(() => vigente && setResultados([]))
        .finally(() => vigente && setBuscando(false))
    }, 250)
    return () => {
      vigente = false
      clearTimeout(temporizador)
    }
  }, [texto])

  const ir = (item: ItemBusqueda) => {
    onCerrar()
    navegar(item.ruta)
  }

  const alTeclear = (evento: React.KeyboardEvent) => {
    if (evento.key === 'Escape') {
      onCerrar()
      return
    }
    if (resultados.length === 0) return
    if (evento.key === 'ArrowDown') {
      evento.preventDefault()
      setResaltado((i) => (i + 1) % resultados.length)
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault()
      setResaltado((i) => (i - 1 + resultados.length) % resultados.length)
    } else if (evento.key === 'Enter') {
      evento.preventDefault()
      ir(resultados[resaltado])
    }
  }

  const ayuda = useMemo(
    () => (texto.trim().length < 2 ? 'Escribe al menos 2 caracteres' : null),
    [texto],
  )

  if (!abierto) return null

  return (
    <div className="no-imprimir fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onCerrar} aria-hidden />
      <div className="relative w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
          <IconoBuscar className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={entrada}
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            onKeyDown={alTeclear}
            placeholder="Buscar cliente, orden o receta…"
            className="w-full border-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          <kbd className="shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
            Esc
          </kbd>
        </div>

        <div className="max-h-[50vh] overflow-y-auto">
          {ayuda && <p className="px-4 py-6 text-center text-xs text-slate-500">{ayuda}</p>}
          {!ayuda && buscando && (
            <p className="px-4 py-6 text-center text-xs text-slate-500">Buscando…</p>
          )}
          {!ayuda && !buscando && resultados.length === 0 && (
            <p className="px-4 py-6 text-center text-xs text-slate-500">
              Sin resultados para «{texto.trim()}»
            </p>
          )}
          {!buscando &&
            resultados.map((item, indice) => (
              <button
                key={`${item.tipo}-${item.id}`}
                type="button"
                onMouseEnter={() => setResaltado(indice)}
                onClick={() => ir(item)}
                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${
                  indice === resaltado ? 'bg-brand-50' : 'hover:bg-slate-50'
                }`}
              >
                <span className="w-16 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-center text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  {ETIQUETA_TIPO[item.tipo]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">
                    {item.titulo}
                  </span>
                  <span className="block truncate text-xs text-slate-500">{item.detalle}</span>
                </span>
              </button>
            ))}
        </div>
      </div>
    </div>
  )
}

export default BuscadorGlobal
