import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSesion } from '../lib/SesionContexto'
import { ErrorApi } from '../services/clienteHttp'
import { Isotipo } from '../components/Marca'
import BotonGoogle, { googleConfigurado } from '../components/BotonGoogle'
import { enlaceSoporte, soporteConfigurado } from '../lib/soporte'

const LoginPage = () => {
  const { iniciar, iniciarConGoogle } = useSesion()
  const navegar = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mostrarPassword, setMostrarPassword] = useState(false)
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

  const entrarConGoogle = async (idToken: string) => {
    setError(null)
    setEnviando(true)
    try {
      await iniciarConGoogle(idToken)
      navegar('/', { replace: true })
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible iniciar sesión con Google')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-950 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,#254eeb55,transparent_55%),radial-gradient(circle_at_80%_70%,#1fa38544,transparent_50%)]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            <Isotipo tamano={44} />
            <div>
              <p className="text-lg font-extrabold tracking-tight text-white">Enfoca</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-300">
                Ópticas · Chile
              </p>
            </div>
          </div>

          <div>
            <h2 className="max-w-md text-3xl font-extrabold leading-tight tracking-tight text-white">
              Todo el mostrador, el taller y la agenda en una sola pantalla.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-brand-200">
              Libro de recetas MINSAL, control de stock, caja y reserva de horas online para tus
              pacientes.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {['Folio correlativo', 'Multi-óptica', 'Reserva online'].map((texto) => (
                <span
                  key={texto}
                  className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-100 ring-1 ring-white/15"
                >
                  {texto}
                </span>
              ))}
            </div>
          </div>

          <p className="text-xs text-brand-300">© {new Date().getFullYear()} Enfoca</p>
        </div>
      </div>

      <div className="relative flex items-center justify-center bg-[#f6f8fb] px-6 py-12">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_15%,#254eeb14,transparent_45%),radial-gradient(circle_at_25%_85%,#1fa38512,transparent_45%)]" />
        <div className="relative w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Isotipo tamano={52} className="mb-3" />
            <p className="text-lg font-extrabold tracking-tight text-slate-900">Enfoca</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-600">
              Ópticas · Chile
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-lift sm:p-10">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Bienvenido de vuelta
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Ingresa con tu correo y contraseña para continuar.
            </p>

            <form className="mt-7 grid gap-4" onSubmit={enviar}>
              <div>
                <label className="etiqueta" htmlFor="email">
                  Correo electrónico
                </label>
                <div className="relative">
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21.75 6.75v10.5A2.25 2.25 0 0 1 19.5 19.5h-15a2.25 2.25 0 0 1-2.25-2.25V6.75M21.75 6.75A2.25 2.25 0 0 0 19.5 4.5h-15A2.25 2.25 0 0 0 2.25 6.75m19.5 0-8.19 5.46a2.8 2.8 0 0 1-3.12 0L2.25 6.75"
                    />
                  </svg>
                  <input
                    id="email"
                    type="email"
                    className="campo pl-10"
                    placeholder="nombre@optica.cl"
                    autoComplete="username"
                    value={email}
                    onChange={(evento) => setEmail(evento.target.value)}
                    disabled={enviando}
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label className="etiqueta" htmlFor="password">
                    Contraseña
                  </label>
                  {soporteConfigurado && (
                    <a
                      href={enlaceSoporte(
                        'Hola, olvidé mi contraseña de Enfoca y necesito restablecerla.',
                      ) ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mb-1 text-xs font-semibold text-brand-600 hover:underline"
                    >
                      ¿Olvidaste tu clave?
                    </a>
                  )}
                </div>
                <div className="relative">
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.5 10.5V6.75a4.5 4.5 0 0 0-9 0v3.75m-.75 0h10.5A2.25 2.25 0 0 1 19.5 12.75v6A2.25 2.25 0 0 1 17.25 21h-10.5A2.25 2.25 0 0 1 4.5 18.75v-6A2.25 2.25 0 0 1 6.75 10.5Zm5.25 4.125v2.25"
                    />
                  </svg>
                  <input
                    id="password"
                    type={mostrarPassword ? 'text' : 'password'}
                    className="campo pl-10 pr-12"
                    placeholder="••••••••"
                    autoComplete="current-password"
                    value={password}
                    onChange={(evento) => setPassword(evento.target.value)}
                    disabled={enviando}
                    required
                  />
                  <button
                    type="button"
                    className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    onClick={() => setMostrarPassword((valor) => !valor)}
                    aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    aria-pressed={mostrarPassword}
                    aria-controls="password"
                  >
                    {mostrarPassword ? (
                      <svg
                        aria-hidden="true"
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88"
                        />
                      </svg>
                    ) : (
                      <svg
                        aria-hidden="true"
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                        />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" defaultChecked className="rounded border-slate-300" />
                Mantener sesión iniciada
              </label>

              {error && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="boton-primario w-full"
                disabled={enviando}
                aria-busy={enviando}
              >
                {enviando && (
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4Z"
                    />
                  </svg>
                )}
                {enviando ? 'Ingresando…' : 'Ingresar'}
              </button>
            </form>

            {googleConfigurado && (
              <div className="mt-5 grid gap-3">
                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    o
                  </span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>
                <BotonGoogle onCredencial={entrarConGoogle} />
              </div>
            )}

            <p className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
              ¿Todavía no tienes cuenta?{' '}
              <Link to="/registro" className="font-semibold text-brand-700 hover:underline">
                Regístrate gratis
              </Link>
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            Enfoca · Software para ópticas
          </p>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
