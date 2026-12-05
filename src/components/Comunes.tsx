import type { ReactNode } from 'react'
import { ErrorApi } from '../services/clienteHttp'

export const Cargando = ({ texto = 'Cargando…' }: { texto?: string }) => (
  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
    {texto}
  </div>
)

export const MensajeError = ({ error, onReintentar }: { error: unknown; onReintentar?: () => void }) => {
  const mensaje =
    error instanceof ErrorApi
      ? error.mensaje
      : error instanceof Error
        ? error.message
        : 'Ocurrió un error inesperado'
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <span className="font-semibold">Error:</span>
      <span className="min-w-0 flex-1">{mensaje}</span>
      {onReintentar && (
        <button type="button" className="boton-secundario" onClick={onReintentar}>
          Reintentar
        </button>
      )}
    </div>
  )
}

export const MensajeVacio = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">
    {children}
  </div>
)

export const ChipEstado = ({ estado, etiqueta, clase }: { estado: string; etiqueta: string; clase: string }) => (
  <span className={`chip ${clase}`} title={estado}>
    {etiqueta}
  </span>
)

export const Aviso = ({
  tipo = 'info',
  children,
}: {
  tipo?: 'info' | 'exito' | 'alerta'
  children: ReactNode
}) => {
  const clases = {
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    exito: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    alerta: 'border-amber-200 bg-amber-50 text-amber-900',
  }
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm ${clases[tipo]}`} role="status">
      {children}
    </div>
  )
}

export const Modal = ({
  abierto,
  titulo,
  children,
  onCerrar,
  ancho = 'lg',
}: {
  abierto: boolean
  titulo: string
  children: ReactNode
  /** Sin manejador no se muestra la ✕: el panel es la vista, no un dialogo. */
  onCerrar?: () => void
  /** Ancho maximo del panel. 'lg' por defecto; 'amplio' para formularios anchos. */
  ancho?: 'lg' | 'amplio' | 'completo'
}) => {
  if (!abierto) return null
  const claseAncho =
    ancho === 'completo'
      ? 'max-w-6xl'
      : ancho === 'amplio'
        ? 'max-w-4xl'
        : 'max-w-lg'
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4">
      <div className={`mt-10 w-full ${claseAncho} rounded-xl bg-white shadow-xl`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-base font-bold text-slate-900">{titulo}</h2>
          {onCerrar && (
            <button
              type="button"
              onClick={onCerrar}
              className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Cerrar"
            >
              ✕
            </button>
          )}
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}
