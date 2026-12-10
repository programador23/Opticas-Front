import { useCallback, useEffect, useRef, useState } from 'react'
import { Aviso, BotonCargando, Cargando, MensajeError } from '../components/Comunes'
import TelefonoChileInput from '../components/TelefonoChileInput'
import { COLORES_SUGERIDOS, COLOR_MARCA_POR_DEFECTO } from '../lib/paleta'
import { normalizarTelefonoChile } from '../lib/formato'
import { ErrorApi } from '../services/clienteHttp'
import {
  actualizarMiOptica,
  obtenerMiOptica,
  quitarLogoMiOptica,
  subirLogoMiOptica,
  type MiOptica,
  type SolicitudMiOptica,
} from '../services/apiMiOptica'
import ImportarClientes from '../components/ImportarClientes'
import ConfiguracionTributaria from '../components/ConfiguracionTributaria'
import VistaPreviaTicket from '../components/VistaPreviaTicket'

const formularioVacio: SolicitudMiOptica = {
  nombre: '',
  razonSocial: '',
  giro: '',
  direccion: '',
  comuna: '',
  region: '',
  telefono: '',
  emailContacto: '',
  sitioWeb: '',
  colorMarca: COLOR_MARCA_POR_DEFECTO,
  pieDocumento: '',
  mensajeReceta: '',
  diasAlertaStock: 30,
  horaApertura: '09:00',
  horaCierre: '19:00',
}

/**
 * Pestanas de Ajustes. La pagina reunia siete secciones en una sola columna de
 * mas de 3.000 px, con un unico boton de guardar al final: si el usuario
 * cambiaba el color y se iba, el cambio se perdia sin aviso.
 */
type Pestana = 'general' | 'apariencia' | 'boletas'

const PESTANAS: { clave: Pestana; nombre: string }[] = [
  { clave: 'general', nombre: 'General' },
  { clave: 'apariencia', nombre: 'Apariencia' },
  { clave: 'boletas', nombre: 'Boletas' },
]

const MiOpticaPage = () => {
  const [optica, setOptica] = useState<MiOptica | null>(null)
  const [formulario, setFormulario] = useState<SolicitudMiOptica>(formularioVacio)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [pestana, setPestana] = useState<Pestana>('general')
  const entradaLogo = useRef<HTMLInputElement>(null)
  const [subiendoLogo, setSubiendoLogo] = useState(false)
  const [errorLogo, setErrorLogo] = useState<string | null>(null)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    obtenerMiOptica()
      .then((datos) => {
        setOptica(datos)
        setFormulario({
          nombre: datos.nombre,
          razonSocial: datos.razonSocial ?? '',
          giro: datos.giro ?? '',
          direccion: datos.direccion,
          comuna: datos.comuna,
          region: datos.region ?? '',
          telefono: datos.telefono ?? '',
          emailContacto: datos.emailContacto ?? '',
          sitioWeb: datos.sitioWeb ?? '',
          colorMarca: datos.colorMarca,
          pieDocumento: datos.pieDocumento ?? '',
          mensajeReceta: datos.mensajeReceta ?? '',
          diasAlertaStock: datos.diasAlertaStock,
          horaApertura: datos.horaApertura,
          horaCierre: datos.horaCierre,
        })
      })
      .catch(setError)
      .finally(() => setCargando(false))
  }, [])

  useEffect(cargar, [cargar])

  const cambiar = <K extends keyof SolicitudMiOptica>(campo: K, valor: SolicitudMiOptica[K]) =>
    setFormulario((actual) => ({ ...actual, [campo]: valor }))

  /** Valida el archivo en el cliente para no esperar el rechazo del servidor. */
  const elegirLogo = async (archivo: File | null) => {
    setErrorLogo(null)
    if (!archivo) return
    if (archivo.size > 512 * 1024) {
      setErrorLogo('El logo no puede superar los 512 KB.')
      return
    }
    if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(archivo.type)) {
      setErrorLogo('El archivo debe ser PNG, JPG o SVG.')
      return
    }
    setSubiendoLogo(true)
    try {
      const actualizada = await subirLogoMiOptica(archivo)
      setOptica(actualizada)
      setAviso('El logo se actualizó correctamente.')
    } catch (ex) {
      setErrorLogo(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible subir el logo')
    } finally {
      setSubiendoLogo(false)
      if (entradaLogo.current) entradaLogo.current.value = ''
    }
  }

  const quitarLogo = async () => {
    setErrorLogo(null)
    setSubiendoLogo(true)
    try {
      const actualizada = await quitarLogoMiOptica()
      setOptica(actualizada)
      setAviso('Se quitó el logo: ahora se usa el isotipo de Enfoca.')
    } catch (ex) {
      setErrorLogo(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible quitar el logo')
    } finally {
      setSubiendoLogo(false)
    }
  }

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setErrorFormulario(null)
    setAviso(null)

    if (formulario.horaCierre <= formulario.horaApertura) {
      setErrorFormulario('La hora de cierre debe ser posterior a la de apertura.')
      return
    }

    setGuardando(true)
    try {
      const actualizada = await actualizarMiOptica({
        ...formulario,
        telefono: normalizarTelefonoChile(formulario.telefono ?? '') || null,
      })
      setOptica(actualizada)
      setAviso('Los datos de la óptica se guardaron correctamente.')
    } catch (ex) {
      setErrorFormulario(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible guardar los cambios',
      )
    } finally {
      setGuardando(false)
    }
  }

  if (cargando) return <Cargando texto="Cargando la configuración…" />
  if (error != null) return <MensajeError error={error} onReintentar={cargar} />

  return (
    <div className="grid gap-5">
      <header className="border-b border-slate-200 pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-700">
          Configuración
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Ajustes</h1>
        <p className="mt-1 text-sm text-slate-500">
          Datos de la óptica, identidad visual y preferencias de operación. Los cambios se
          aplican a todo el equipo.
        </p>
      </header>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {errorFormulario && <Aviso tipo="alerta">{errorFormulario}</Aviso>}

      <div
        role="tablist"
        aria-label="Secciones de ajustes"
        className="flex flex-wrap gap-1 border-b border-slate-200"
      >
        {PESTANAS.map((item) => {
          const activa = pestana === item.clave
          return (
            <button
              key={item.clave}
              type="button"
              role="tab"
              id={`pestana-${item.clave}`}
              aria-selected={activa}
              aria-controls={`panel-${item.clave}`}
              onClick={() => {
                setPestana(item.clave)
                setAviso(null)
                setErrorFormulario(null)
              }}
              className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                activa
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
              }`}
            >
              {item.nombre}
            </button>
          )
        })}
      </div>

      {pestana === 'general' && (
        <form
          className="grid gap-5"
          onSubmit={guardar}
          role="tabpanel"
          id="panel-general"
          aria-labelledby="pestana-general"
        >
          <section className="tarjeta rounded-2xl p-5">
            <h2 className="mb-4 text-base font-semibold text-slate-900">Datos de la óptica</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="mi-nombre">
                Nombre comercial
              </label>
              <input
                id="mi-nombre"
                className="campo"
                maxLength={150}
                value={formulario.nombre}
                onChange={(evento) => cambiar('nombre', evento.target.value)}
                required
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-razon">
                Razón social
              </label>
              <input
                id="mi-razon"
                className="campo"
                maxLength={200}
                value={formulario.razonSocial ?? ''}
                onChange={(evento) => cambiar('razonSocial', evento.target.value)}
                placeholder="Se imprime en los documentos"
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-giro">
                Giro
              </label>
              <input
                id="mi-giro"
                className="campo"
                maxLength={200}
                value={formulario.giro ?? ''}
                onChange={(evento) => cambiar('giro', evento.target.value)}
                placeholder="Comercio al por menor de artículos ópticos"
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-rut">
                RUT empresa
              </label>
              <input
                id="mi-rut"
                className="campo bg-slate-50"
                value={optica?.rutEmpresa ?? ''}
                disabled
                readOnly
              />
              <p className="mt-1 text-xs text-slate-500">
                El RUT lo administra la plataforma: cambiarlo altera la facturación.
              </p>
            </div>
          </div>
        </section>

        <section className="tarjeta rounded-2xl p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Contacto y ubicación</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="mi-direccion">
                Dirección
              </label>
              <input
                id="mi-direccion"
                className="campo"
                maxLength={250}
                value={formulario.direccion}
                onChange={(evento) => cambiar('direccion', evento.target.value)}
                required
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-comuna">
                Comuna
              </label>
              <input
                id="mi-comuna"
                className="campo"
                maxLength={100}
                value={formulario.comuna}
                onChange={(evento) => cambiar('comuna', evento.target.value)}
                required
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-region">
                Región
              </label>
              <input
                id="mi-region"
                className="campo"
                maxLength={100}
                value={formulario.region ?? ''}
                onChange={(evento) => cambiar('region', evento.target.value)}
                placeholder="Región Metropolitana"
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-telefono">
                Teléfono
              </label>
              <TelefonoChileInput
                id="mi-telefono"
                value={formulario.telefono ?? ''}
                onChange={(valor) => cambiar('telefono', valor)}
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-email">
                Correo de contacto
              </label>
              <input
                id="mi-email"
                type="email"
                className="campo"
                maxLength={150}
                value={formulario.emailContacto ?? ''}
                onChange={(evento) => cambiar('emailContacto', evento.target.value)}
                placeholder="contacto@mioptica.cl"
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-web">
                Sitio web
              </label>
              <input
                id="mi-web"
                className="campo"
                maxLength={200}
                value={formulario.sitioWeb ?? ''}
                onChange={(evento) => cambiar('sitioWeb', evento.target.value)}
                placeholder="https://mioptica.cl"
              />
            </div>
          </div>
        </section>

          <section className="tarjeta rounded-2xl p-5">
            <h2 className="mb-1 text-base font-semibold text-slate-900">Operación</h2>
          <p className="mb-4 text-xs text-slate-500">
            Ajustes que afectan el día a día del mostrador y la agenda.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="etiqueta" htmlFor="mi-apertura">
                Hora de apertura
              </label>
              <input
                id="mi-apertura"
                type="time"
                className="campo"
                value={formulario.horaApertura}
                onChange={(evento) => cambiar('horaApertura', evento.target.value)}
                required
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-cierre">
                Hora de cierre
              </label>
              <input
                id="mi-cierre"
                type="time"
                className="campo"
                value={formulario.horaCierre}
                onChange={(evento) => cambiar('horaCierre', evento.target.value)}
                required
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-alerta">
                Días de aviso de stock bajo
              </label>
              <input
                id="mi-alerta"
                type="number"
                className="campo"
                min={1}
                max={365}
                value={formulario.diasAlertaStock}
                onChange={(evento) => cambiar('diasAlertaStock', Number(evento.target.value))}
                required
              />
              <p className="mt-1 text-xs text-slate-500">
                Se avisa cuando el stock alcanza para menos días que este valor.
              </p>
            </div>
          </div>
        </section>

        <section className="tarjeta rounded-2xl p-5">
          <h2 className="mb-1 text-base font-semibold text-slate-900">Textos de documentos</h2>
          <p className="mb-4 text-xs text-slate-500">
            Aparecen al pie de las recetas y comprobantes que imprime la óptica.
          </p>
          <div className="grid gap-4">
            <div>
              <label className="etiqueta" htmlFor="mi-pie">
                Pie de documentos
              </label>
              <input
                id="mi-pie"
                className="campo"
                maxLength={300}
                value={formulario.pieDocumento ?? ''}
                onChange={(evento) => cambiar('pieDocumento', evento.target.value)}
                placeholder="Óptica Visión Clara · Av. Providencia 1234 · +56 9 1234 5678"
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="mi-mensaje">
                Mensaje en las recetas
              </label>
              <textarea
                id="mi-mensaje"
                className="campo min-h-[80px]"
                maxLength={500}
                value={formulario.mensajeReceta ?? ''}
                onChange={(evento) => cambiar('mensajeReceta', evento.target.value)}
                placeholder="Recuerde controlar su visión cada 12 meses."
              />
            </div>
          </div>
        </section>

          <div className="flex justify-end">
            <BotonCargando
              type="submit"
              cargando={guardando}
              texto="Guardar cambios"
              textoCargando="Guardando…"
            />
          </div>
        </form>
      )}

      {pestana === 'apariencia' && (
        <form
          className="grid gap-5"
          onSubmit={guardar}
          role="tabpanel"
          id="panel-apariencia"
          aria-labelledby="pestana-apariencia"
        >
          <section className="tarjeta rounded-2xl p-5">
            <h2 className="mb-1 text-base font-semibold text-slate-900">Identidad visual</h2>
            <p className="mb-4 text-xs text-slate-500">
              El color tiñe los botones, enlaces y encabezados de todo el sistema.
            </p>
            <div className="grid gap-4">
              <div>
                <label className="etiqueta" htmlFor="mi-color">
                  Color de la interfaz
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="mi-color"
                    type="color"
                    className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300"
                    value={formulario.colorMarca}
                    onChange={(evento) => cambiar('colorMarca', evento.target.value.toUpperCase())}
                  />
                  <span className="font-mono text-sm text-slate-600">{formulario.colorMarca}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {COLORES_SUGERIDOS.map((color) => (
                    <button
                      key={color.valor}
                      type="button"
                      title={color.nombre}
                      aria-label={color.nombre}
                      aria-pressed={formulario.colorMarca === color.valor}
                      onClick={() => cambiar('colorMarca', color.valor)}
                      className={`h-8 w-8 rounded-full ring-offset-2 transition ${
                        formulario.colorMarca === color.valor
                          ? 'ring-2 ring-slate-900'
                          : 'ring-1 ring-slate-200 hover:ring-slate-400'
                      }`}
                      style={{ backgroundColor: color.valor }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="etiqueta">Logo</p>
                <p className="text-xs text-slate-500">
                  PNG, JPG o SVG de hasta 512 KB. Sin logo propio se usa el isotipo de Enfoca.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {optica?.logoHash ? (
                    <img
                      src={`/api/opticas/${optica.id}/logo?v=${optica.logoHash}`}
                      alt={`Logo de ${optica.nombre}`}
                      className="h-16 w-16 rounded-lg border border-slate-200 object-contain p-1"
                    />
                  ) : (
                    <span className="grid h-16 w-16 place-items-center rounded-lg border border-dashed border-slate-300 text-[10px] text-slate-400">
                      Sin logo
                    </span>
                  )}
                  <div className="grid gap-2">
                    <input
                      ref={entradaLogo}
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml"
                      className="hidden"
                      onChange={(evento) => void elegirLogo(evento.target.files?.[0] ?? null)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="boton-secundario"
                        onClick={() => entradaLogo.current?.click()}
                        disabled={subiendoLogo}
                      >
                        {subiendoLogo
                          ? 'Subiendo…'
                          : optica?.logoHash
                            ? 'Reemplazar logo'
                            : 'Subir logo'}
                      </button>
                      {optica?.logoHash && (
                        <button
                          type="button"
                          className="boton-secundario"
                          onClick={() => void quitarLogo()}
                          disabled={subiendoLogo}
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                {errorLogo && <p className="mt-2 text-xs text-rose-700">{errorLogo}</p>}
              </div>
            </div>
          </section>

          <div className="flex justify-end">
            <BotonCargando
              type="submit"
              cargando={guardando}
              texto="Guardar cambios"
              textoCargando="Guardando…"
            />
          </div>
        </form>
      )}

      {pestana === 'boletas' && (
        <div
          role="tabpanel"
          id="panel-boletas"
          aria-labelledby="pestana-boletas"
          className="grid gap-5"
        >
          <ConfiguracionTributaria />
          <VistaPreviaTicket />
        </div>
      )}

      {pestana === 'general' && <ImportarClientes />}
    </div>
  )
}

export default MiOpticaPage
