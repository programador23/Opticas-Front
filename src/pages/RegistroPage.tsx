import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Isotipo } from '../components/Marca'
import { MensajeError } from '../components/Comunes'
import BotonGoogle, { googleConfigurado } from '../components/BotonGoogle'
import TelefonoChileInput from '../components/TelefonoChileInput'
import { ErrorApi } from '../services/clienteHttp'
import {
  formatearRut,
  formatoClp,
  formatoFecha,
  normalizarTelefonoChile,
  validarRut,
} from '../lib/formato'
import { COLORES_SUGERIDOS, COLOR_MARCA_POR_DEFECTO } from '../lib/paleta'
import { listarPlanes, registrarOptica, registrarOpticaConLogo } from '../services/apiSuscripciones'
import type { Plan, RegistroCreado } from '../lib/tipos'

const RegistroPage = () => {
  const [planes, setPlanes] = useState<Plan[]>([])
  const [cargandoPlanes, setCargandoPlanes] = useState(true)
  const [errorPlanes, setErrorPlanes] = useState<unknown>(null)

  const [nombreOptica, setNombreOptica] = useState('')
  const [rutEmpresa, setRutEmpresa] = useState('')
  const [rutTocado, setRutTocado] = useState(false)
  const [direccion, setDireccion] = useState('')
  const [comuna, setComuna] = useState('')
  const [telefono, setTelefono] = useState('')
  const [colorMarca, setColorMarca] = useState(COLOR_MARCA_POR_DEFECTO)
  const [logo, setLogo] = useState<File | null>(null)
  const [vistaLogo, setVistaLogo] = useState<string | null>(null)
  const [errorLogo, setErrorLogo] = useState<string | null>(null)
  const [adminNombre, setAdminNombre] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  // Cuenta de Google ya verificada por el proveedor: si existe, no se pide
  // contrasena y el correo queda fijo.
  const [googleIdToken, setGoogleIdToken] = useState<string | null>(null)
  const [googleEmail, setGoogleEmail] = useState<string | null>(null)

  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [creado, setCreado] = useState<RegistroCreado | null>(null)

  useEffect(() => {
    listarPlanes()
      .then(setPlanes)
      .catch(setErrorPlanes)
      .finally(() => setCargandoPlanes(false))
  }, [])

  /** Lee el correo del payload del ID token solo para mostrarlo en pantalla. */
  const correoDelToken = (idToken: string): string | null => {
    try {
      const payload = idToken.split('.')[1]
      const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
      return typeof json.email === 'string' ? json.email : null
    } catch {
      return null
    }
  }

  const vincularGoogle = (idToken: string) => {
    setError(null)
    const correo = correoDelToken(idToken)
    if (!correo) {
      setError(new Error('No fue posible leer la cuenta de Google. Intente nuevamente.'))
      return
    }
    setGoogleIdToken(idToken)
    setGoogleEmail(correo)
    setAdminEmail(correo)
    setAdminPassword('')
  }

  const desvincularGoogle = () => {
    setGoogleIdToken(null)
    setGoogleEmail(null)
    setAdminEmail('')
  }

  const rutInvalido = rutTocado && rutEmpresa !== '' && !validarRut(rutEmpresa)

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setError(null)
    if (!validarRut(rutEmpresa)) {
      setRutTocado(true)
      setError(new Error('El RUT de la empresa no es válido.'))
      return
    }
    setEnviando(true)
    try {
      const datos = {
        nombreOptica: nombreOptica.trim(),
        rutEmpresa,
        direccion: direccion.trim(),
        comuna: comuna.trim(),
        telefono: normalizarTelefonoChile(telefono) || undefined,
        colorMarca,
        adminNombre: adminNombre.trim(),
        adminEmail: adminEmail.trim(),
        ...(googleIdToken ? { googleIdToken } : { adminPassword }),
      }
      const resultado = logo
        ? await registrarOpticaConLogo(datos, logo)
        : await registrarOptica(datos)
      setCreado(resultado)
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex : new Error('No fue posible completar el registro'))
    } finally {
      setEnviando(false)
    }
  }

  /** Valida el archivo en el cliente para no esperar el rechazo del servidor. */
  const elegirLogo = (archivo: File | null) => {
    setErrorLogo(null)
    if (!archivo) {
      setLogo(null)
      setVistaLogo(null)
      return
    }
    if (archivo.size > 512 * 1024) {
      setErrorLogo('El logo no puede superar los 512 KB.')
      return
    }
    if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(archivo.type)) {
      setErrorLogo('El archivo debe ser PNG, JPG o SVG.')
      return
    }
    setLogo(archivo)
    setVistaLogo(URL.createObjectURL(archivo))
  }

  if (creado) {
    return (
      <main className="min-h-screen bg-brand-950 px-4 py-10">
        <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_20%,#254eeb55,transparent_55%),radial-gradient(circle_at_80%_70%,#1fa38544,transparent_50%)]" />
        <div className="relative mx-auto grid w-full max-w-lg gap-5">
          <header className="text-center">
            <Isotipo tamano={56} className="mx-auto mb-3" color={colorMarca} />
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80">
              Registro completado
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
              {creado.nombre}
            </h1>
          </header>

          <div className="rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 grid place-items-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-100">
                <svg
                  aria-hidden="true"
                  className="h-7 w-7 text-emerald-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                </svg>
              </span>
            </div>
            <h2 className="text-center text-lg font-bold text-slate-900">¡Todo listo!</h2>
            <p className="mt-2 text-center text-sm text-slate-600">
              Tu óptica tiene <span className="font-semibold text-slate-900">{creado.diasPrueba} días</span>{' '}
              de prueba gratuita. Ya puedes ingresar con el correo y la contraseña que registraste.
            </p>
            <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
              Tu enlace de reserva pública es{' '}
              <span className="font-mono text-slate-700">/agenda/{creado.slug}</span>
            </p>
            <Link to="/login" className="boton-primario mt-5 w-full">
              Ir a iniciar sesión
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-brand-950 px-4 py-10">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_20%,#254eeb55,transparent_55%),radial-gradient(circle_at_80%_70%,#1fa38544,transparent_50%)]" />
      <div className="relative mx-auto grid w-full max-w-2xl gap-5">
        <header className="text-center">
          <Isotipo tamano={56} className="mx-auto mb-3" color={colorMarca} />
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80">
            Registro de ópticas
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
            Crea tu cuenta en Enfoca
          </h1>
          <p className="mt-1 text-sm text-white/80">
            14 días de prueba gratis. Sin tarjeta.
          </p>
        </header>

        {!cargandoPlanes && planes.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-3">
            {planes.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-xl border p-4 ${
                  plan.destacado
                    ? 'border-brand-300 bg-white shadow-lg ring-2 ring-brand-400'
                    : 'border-white/20 bg-white/10'
                }`}
              >
                <p
                  className={`text-xs font-bold uppercase tracking-wide ${
                    plan.destacado ? 'text-brand-700' : 'text-white/70'
                  }`}
                >
                  {plan.nombre}
                </p>
                {!plan.permanente &&
                  plan.ofertaVigente === true &&
                  (plan.ofertaMensualClp != null || plan.ofertaAnualClp != null) && (
                    <p
                      className={`mt-1 text-[10px] font-semibold ${
                        plan.destacado ? 'text-emerald-700' : 'text-emerald-200'
                      }`}
                    >
                      Oferta vigente
                      {plan.ofertaHasta ? ` hasta ${formatoFecha(plan.ofertaHasta)}` : ''}
                    </p>
                  )}
                <p
                  className={`mt-1 text-lg font-extrabold ${
                    plan.destacado ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {!plan.permanente &&
                  plan.ofertaVigente === true &&
                  plan.ofertaMensualClp != null ? (
                    <>
                      <span
                        className={`mr-1 text-sm font-medium line-through ${
                          plan.destacado ? 'text-slate-400' : 'text-white/50'
                        }`}
                      >
                        {formatoClp(plan.precioMensualClp)}
                      </span>
                      {formatoClp(plan.ofertaMensualClp)}
                    </>
                  ) : (
                    formatoClp(
                      plan.permanente ? (plan.precioPermanenteClp ?? 0) : plan.precioMensualClp,
                    )
                  )}
                  <span
                    className={`text-xs font-medium ${
                      plan.destacado ? 'text-slate-500' : 'text-white/60'
                    }`}
                  >
                    {' '}
                    {plan.permanente ? 'pago único' : '/mes'}
                  </span>
                </p>
                <p
                  className={`mt-1 text-[11px] ${
                    plan.destacado ? 'text-slate-500' : 'text-white/60'
                  }`}
                >
                  {plan.permanente
                    ? 'Sin vencimiento'
                    : plan.ofertaVigente === true && plan.ofertaAnualClp != null
                      ? (
                        <>
                          o{' '}
                          <span
                            className={`line-through ${
                              plan.destacado ? 'text-slate-400' : 'text-white/50'
                            }`}
                          >
                            {formatoClp(plan.precioAnualClp)}
                          </span>{' '}
                          <span
                            className={
                              plan.destacado
                                ? 'font-semibold text-emerald-700'
                                : 'font-semibold text-emerald-200'
                            }
                          >
                            {formatoClp(plan.ofertaAnualClp)}
                          </span>{' '}
                          al año
                        </>
                      )
                      : `o ${formatoClp(plan.precioAnualClp)} al año`}
                </p>
                <p
                  className={`mt-2 text-xs leading-snug ${
                    plan.destacado ? 'text-slate-600' : 'text-white/70'
                  }`}
                >
                  {plan.maxUsuarios == null
                    ? 'Usuarios ilimitados'
                    : `Hasta ${plan.maxUsuarios} usuarios`}
                </p>
                <p
                  className={`text-xs leading-snug ${
                    plan.destacado ? 'text-slate-600' : 'text-white/70'
                  }`}
                >
                  {plan.maxSucursales == null
                    ? 'Sucursales ilimitadas'
                    : `${plan.maxSucursales} ${plan.maxSucursales === 1 ? 'sucursal incluida' : 'sucursales incluidas'}`}
                  {plan.precioSucursalExtraClp != null &&
                    ` · +${formatoClp(plan.precioSucursalExtraClp)} por extra/mes`}
                </p>
              </div>
            ))}
          </div>
        )}

        {errorPlanes != null && (
          <div className="rounded-xl bg-white p-4">
            <MensajeError error={errorPlanes} />
          </div>
        )}

        <form className="grid gap-4 rounded-2xl bg-white p-6 shadow-2xl" onSubmit={enviar}>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Datos de la óptica
          </p>

          <div>
            <label className="etiqueta" htmlFor="reg-nombre">
              Nombre de la óptica
            </label>
            <input
              id="reg-nombre"
              className="campo"
              maxLength={150}
              value={nombreOptica}
              onChange={(evento) => setNombreOptica(evento.target.value)}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="reg-rut">
                RUT empresa
              </label>
              <input
                id="reg-rut"
                className="campo"
                placeholder="76543210-3"
                autoComplete="off"
                maxLength={10}
                aria-invalid={rutInvalido}
                aria-describedby={rutInvalido ? 'reg-rut-error' : undefined}
                value={rutEmpresa}
                onChange={(evento) => setRutEmpresa(formatearRut(evento.target.value))}
                onBlur={() => setRutTocado(true)}
                required
              />
              {rutInvalido && (
                <p id="reg-rut-error" role="alert" className="mt-1 text-xs font-medium text-rose-700">
                  El RUT no es válido. Revisa el número y el dígito verificador.
                </p>
              )}
            </div>
            <div>
              <label className="etiqueta" htmlFor="reg-telefono">
                Teléfono
              </label>
              <TelefonoChileInput id="reg-telefono" value={telefono} onChange={setTelefono} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="reg-direccion">
                Dirección
              </label>
              <input
                id="reg-direccion"
                className="campo"
                maxLength={250}
                value={direccion}
                onChange={(evento) => setDireccion(evento.target.value)}
                required
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="reg-comuna">
                Comuna
              </label>
              <input
                id="reg-comuna"
                className="campo"
                maxLength={100}
                value={comuna}
                onChange={(evento) => setComuna(evento.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <p className="etiqueta">Color de la interfaz</p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="color"
                className="h-9 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                value={colorMarca}
                onChange={(evento) => setColorMarca(evento.target.value.toUpperCase())}
                aria-label="Color de la interfaz"
              />
              <div className="flex flex-wrap gap-1.5">
                {COLORES_SUGERIDOS.map(({ nombre, valor }) => (
                  <button
                    key={valor}
                    type="button"
                    title={nombre}
                    aria-label={nombre}
                    aria-pressed={colorMarca.toUpperCase() === valor}
                    onClick={() => setColorMarca(valor)}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 transition ${
                      colorMarca.toUpperCase() === valor
                        ? 'ring-slate-900'
                        : 'ring-transparent hover:ring-slate-300'
                    }`}
                    style={{ backgroundColor: valor }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="etiqueta">Logo de la óptica</p>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <Isotipo tamano={48} logoUrl={vistaLogo} color={colorMarca} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-800">
                  {logo ? logo.name : 'Sin logo propio'}
                </p>
                <p className="text-xs text-slate-500">
                  PNG, JPG o SVG de hasta 512 KB. Si no subes uno se usa el isotipo de Enfoca.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="boton-mini cursor-pointer">
                  {logo ? 'Cambiar' : 'Subir logo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml"
                    className="hidden"
                    onChange={(evento) => elegirLogo(evento.target.files?.[0] ?? null)}
                  />
                </label>
                {logo && (
                  <button
                    type="button"
                    className="boton-mini-peligro"
                    onClick={() => elegirLogo(null)}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>
            {errorLogo && <p className="mt-1 text-xs text-rose-600">{errorLogo}</p>}
          </div>

          <hr className="my-1 border-slate-200" />
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Tu cuenta de administrador
          </p>

          <div>
            <label className="etiqueta" htmlFor="reg-admin-nombre">
              Nombre
            </label>
            <input
              id="reg-admin-nombre"
              className="campo"
              maxLength={120}
              value={adminNombre}
              onChange={(evento) => setAdminNombre(evento.target.value)}
              required
            />
          </div>

          {googleIdToken ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white">
                <svg aria-hidden="true" className="h-4 w-4 text-emerald-600" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.28 7.03-4.9 4.9a.75.75 0 0 1-1.06 0l-2.6-2.6a.75.75 0 1 1 1.06-1.06l2.07 2.07 4.37-4.37a.75.75 0 1 1 1.06 1.06Z" />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-emerald-900">Cuenta de Google vinculada</p>
                <p className="truncate text-xs text-emerald-700">{googleEmail}</p>
              </div>
              <button type="button" className="boton-secundario" onClick={desvincularGoogle}>
                Cambiar
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="etiqueta" htmlFor="reg-admin-email">
                    Correo
                  </label>
                  <input
                    id="reg-admin-email"
                    type="email"
                    className="campo"
                    autoComplete="username"
                    maxLength={150}
                    value={adminEmail}
                    onChange={(evento) => setAdminEmail(evento.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="etiqueta" htmlFor="reg-admin-password">
                    Contraseña
                  </label>
                  <input
                    id="reg-admin-password"
                    type="password"
                    className="campo"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    value={adminPassword}
                    onChange={(evento) => setAdminPassword(evento.target.value)}
                    required
                  />
                </div>
              </div>
              {googleConfigurado && (
                <div className="grid gap-2">
                  <div className="flex items-center gap-3">
                    <span className="h-px flex-1 bg-slate-200" />
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      o regístrate con Google
                    </span>
                    <span className="h-px flex-1 bg-slate-200" />
                  </div>
                  <BotonGoogle onCredencial={vincularGoogle} texto="signup_with" />
                </div>
              )}
            </>
          )}

          {error != null && <MensajeError error={error} />}

          <button type="submit" className="boton-primario w-full" disabled={enviando}>
            {enviando ? 'Creando cuenta…' : 'Crear cuenta y empezar prueba'}
          </button>

          <p className="text-center text-xs text-slate-500">
            ¿Ya tienes cuenta?{' '}
            <Link to="/login" className="font-semibold text-brand-700 hover:underline">
              Inicia sesión
            </Link>
          </p>
        </form>

        <p className="text-center text-xs text-white/70">
          Enfoca · Software para ópticas
        </p>
      </div>
    </main>
  )
}

export default RegistroPage
