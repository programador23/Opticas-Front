import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSesion } from '../lib/SesionContexto'
import { ErrorApi } from '../services/clienteHttp'
import { Isotipo } from '../components/Marca'

const LoginPage = () => {
  const { iniciar } = useSesion()
  const navegar = useNavigate()
  const [email, setEmail] = useState('admin@visionclara.cl')
  const [password, setPassword] = useState('demo1234')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      await iniciar(email.trim(), password)
      navegar('/', { replace: true })
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible iniciar sesión')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-marca-900 via-marca-700 to-sky-500 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <Isotipo tamano={64} className="mx-auto mb-3" />
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Enfoca</h1>
          <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-marca-600">
            Software para ópticas · Chile
          </p>
          <p className="mt-3 text-sm text-slate-500">Ingrese con su correo y contraseña</p>
        </div>

        <form className="grid gap-4" onSubmit={enviar}>
          <div>
            <label className="etiqueta" htmlFor="email">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              className="campo"
              autoComplete="username"
              value={email}
              onChange={(evento) => setEmail(evento.target.value)}
              required
            />
          </div>

          <div>
            <label className="etiqueta" htmlFor="password">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              className="campo"
              autoComplete="current-password"
              value={password}
              onChange={(evento) => setPassword(evento.target.value)}
              required
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}

          <button type="submit" className="boton-primario w-full" disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>

        <div className="mt-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
          <p className="font-semibold text-slate-600">Usuarios demo</p>
          <p>admin@visionclara.cl · vendedor@visionclara.cl</p>
          <p>admin@miradasur.cl — contraseña: demo1234</p>
          <p className="mt-1 font-semibold text-slate-600">Administrador master</p>
          <p>master@opticas.cl — contraseña: master1234</p>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
