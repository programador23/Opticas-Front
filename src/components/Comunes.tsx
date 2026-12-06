import type { ReactNode } from 'react'
import { useEffect } from 'react'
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
  <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-500">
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
  onCerrar: () => void
  /** Ancho maximo del panel. 'lg' por defecto; 'amplio' para formularios anchos. */
  ancho?: 'lg' | 'amplio' | 'completo'
}) => {
  // Escape cierra el modal: es el gesto que todo el mundo espera.
  useEffect(() => {
    if (!abierto) return
    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onCerrar()
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [abierto, onCerrar])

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
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

/**
 * Confirmacion para acciones destructivas o irreversibles. Obliga a leer el
 * contexto antes de confirmar: evita anular o borrar por un clic accidental.
 */
export const ModalConfirmacion = ({
  abierto,
  titulo,
  mensaje,
  detalle,
  advertencia,
  textoConfirmar = 'Confirmar',
  peligro = true,
  confirmando = false,
  onConfirmar,
  onCerrar,
}: {
  abierto: boolean
  titulo: string
  mensaje: ReactNode
  detalle?: ReactNode
  advertencia?: ReactNode
  textoConfirmar?: string
  peligro?: boolean
  confirmando?: boolean
  onConfirmar: () => void
  onCerrar: () => void
}) => (
  <Modal abierto={abierto} titulo={titulo} onCerrar={onCerrar}>
    <div className="grid gap-4">
      <div className="text-sm text-slate-700">{mensaje}</div>
      {detalle && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          {detalle}
        </div>
      )}
      {advertencia && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {advertencia}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="boton-secundario" onClick={onCerrar} disabled={confirmando}>
          Cancelar
        </button>
        <button
          type="button"
          className={peligro ? 'boton-peligro' : 'boton-primario'}
          onClick={onConfirmar}
          disabled={confirmando}
        >
          {confirmando ? 'Procesando…' : textoConfirmar}
        </button>
      </div>
    </div>
  </Modal>
)

/**
 * Estado vacio con accion. Un mensaje util evita que el usuario se pregunte si
 * el sistema fallo o si simplemente no hay datos.
 */
export const EstadoVacio = ({
  titulo,
  descripcion,
  accion,
}: {
  titulo: string
  descripcion?: string
  accion?: { etiqueta: string; onClick: () => void }
}) => (
  <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
    <p className="text-sm font-semibold text-slate-700">{titulo}</p>
    {descripcion && <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">{descripcion}</p>}
    {accion && (
      <button type="button" className="boton-primario mt-4" onClick={accion.onClick}>
        {accion.etiqueta}
      </button>
    )}
  </div>
)

/** Boton con estado de carga: deshabilita y muestra el progreso. */
export const BotonCargando = ({
  cargando,
  texto,
  textoCargando,
  className = 'boton-primario',
  disabled,
  onClick,
  type = 'button',
}: {
  cargando: boolean
  texto: ReactNode
  textoCargando?: string
  className?: string
  disabled?: boolean
  onClick?: () => void
  type?: 'button' | 'submit'
}) => (
  <button
    type={type}
    className={className}
    disabled={cargando || disabled}
    onClick={onClick}
    aria-busy={cargando}
  >
    {cargando && (
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
    )}
    {cargando ? (textoCargando ?? 'Guardando…') : texto}
  </button>
)
