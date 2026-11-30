import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * Evita que un error de render deje la aplicacion en blanco: muestra el
 * mensaje y permite recargar.
 */
class LimiteErrores extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error no controlado en la interfaz', error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 p-4">
        <div className="w-full max-w-lg rounded-xl border border-rose-200 bg-white p-6 shadow">
          <h1 className="text-lg font-bold text-slate-900">Ocurrió un error inesperado</h1>
          <p className="mt-2 text-sm text-slate-600">{error.message}</p>
          <button
            type="button"
            className="boton-primario mt-4"
            onClick={() => window.location.reload()}
          >
            Recargar
          </button>
        </div>
      </div>
    )
  }
}

export default LimiteErrores
