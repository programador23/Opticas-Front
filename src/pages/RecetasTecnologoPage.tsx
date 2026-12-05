import { useCallback, useEffect, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import BuscadorCliente from '../components/BuscadorCliente'
import type { ClienteSeleccionado } from '../components/BuscadorCliente'
import RecetaComprobante from '../components/RecetaComprobante'
import RecetaForm from '../components/RecetaForm'
import FichaClinicaPage from './FichaClinicaPage'
import { useLocation } from 'react-router-dom'
import { formatoFecha, formatoFechaHora, hoyIso } from '../lib/formato'
import { useSesion } from '../lib/SesionContexto'
import type { Atencion, Receta, RecetaSolicitud } from '../lib/tipos'
import { emitirReceta, libroRecetas } from '../services/apiOptica'
import { ErrorApi } from '../services/clienteHttp'

/**
 * Precarga la receta con la refraccion objetiva de la atencion, para que el
 * tecnologo no digite dos veces los mismos valores.
 */
const recetaDesdeAtencion = (atencion: Atencion): RecetaSolicitud => ({
  clienteId: atencion.clienteId,
  fechaEmision: hoyIso(),
  profesionalNombre: atencion.profesionalNombre,
  profesionalId: atencion.profesionalId,
  tipoUso: 'LEJOS',
  odEsfera: atencion.objOdEsfera,
  odCilindro: atencion.objOdCilindro,
  odEje: atencion.objOdEje,
  oiEsfera: atencion.objOiEsfera,
  oiCilindro: atencion.objOiCilindro,
  oiEje: atencion.objOiEje,
})

/**
 * Libro de recetas del tecnologo. Ve solo las recetas que emitio el y puede
 * ingresar nuevas a su propio nombre.
 */
const RecetasTecnologoPage = () => {
  const { sesion } = useSesion()
  const ubicacion = useLocation()
  const [recetas, setRecetas] = useState<Receta[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const [modalAbierto, setModalAbierto] = useState(false)
  const [cliente, setCliente] = useState<ClienteSeleccionado | null>(null)
  const [recetaNueva, setRecetaNueva] = useState<RecetaSolicitud | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [detalle, setDetalle] = useState<Receta | null>(null)
  const [fichaDe, setFichaDe] = useState<{ id: number; nombre: string } | null>(null)
  const [texto, setTexto] = useState('')

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    libroRecetas({ texto: texto || undefined, pagina: 0, tamano: 50 })
      .then((pagina) => setRecetas(pagina.contenido))
      .catch(setError)
      .finally(() => setCargando(false))
  }, [texto])

  useEffect(() => {
    cargar()
  }, [cargar])

  // Si venimos de guardar una ficha, abre la receta precargada.
  useEffect(() => {
    const estado = ubicacion.state as { atencion?: Atencion } | null
    const atencion = estado?.atencion
    if (!atencion) {
      return
    }
    setCliente({
      id: atencion.clienteId,
      rut: atencion.clienteRut,
      rutFormateado: atencion.clienteRut,
      nombreCompleto: atencion.clienteNombre,
      telefonoWhatsapp: null,
    })
    setRecetaNueva(recetaDesdeAtencion(atencion))
    setErrorFormulario(null)
    setModalAbierto(true)
    window.history.replaceState({}, '')
  }, [ubicacion.state])

  const abrirNueva = () => {
    setCliente(null)
    setRecetaNueva(null)
    setErrorFormulario(null)
    setModalAbierto(true)
  }

  /**
   * Al elegir el paciente se crea el borrador de la receta. Sin esto el boton
   * "Emitir receta" queda deshabilitado hasta que el usuario edite un campo.
   */
  const seleccionarCliente = (elegido: ClienteSeleccionado | null) => {
    setCliente(elegido)
    setRecetaNueva(elegido
      ? {
          clienteId: elegido.id,
          fechaEmision: hoyIso(),
          profesionalNombre: sesion?.nombre ?? '',
          tipoUso: 'LEJOS',
        }
      : null)
  }

  const cerrar = () => {
    setModalAbierto(false)
    setCliente(null)
    setRecetaNueva(null)
    setErrorFormulario(null)
  }

  const guardar = async () => {
    if (!cliente || !recetaNueva) {
      setErrorFormulario('Seleccione el paciente y complete la receta.')
      return
    }
    setGuardando(true)
    setErrorFormulario(null)
    try {
      const creada = await emitirReceta({
        ...recetaNueva,
        clienteId: cliente.id,
        // El backend usa el profesional del token; se envia igual para el admin.
        profesionalNombre: recetaNueva.profesionalNombre || sesion?.nombre || '',
      })
      setAviso(`Receta emitida con folio ${creada.folioLibro ?? '—'}`)
      cerrar()
      cargar()
    } catch (ex) {
      setErrorFormulario(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible emitir la receta',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="grid gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Libro de recetas
          </p>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
            Mis recetas
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Recetas emitidas por {sesion?.nombre ?? 'usted'}.
          </p>
        </div>
        <button type="button" className="boton-primario" onClick={abrirNueva}>
          + Ingresar receta
        </button>
      </header>

      <section className="tarjeta p-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-slate-600">Buscar paciente</span>
          <input
            className="campo"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            placeholder="Nombre o RUT del paciente"
          />
        </label>
      </section>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {error != null && <MensajeError error={error} onReintentar={cargar} />}

      {cargando ? (
        <Cargando texto="Cargando recetas…" />
      ) : recetas.length === 0 ? (
        <MensajeVacio>
          Aún no ha emitido recetas. Use «Ingresar receta» para registrar la primera.
        </MensajeVacio>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2">Folio</th>
                <th className="px-3 py-2">Paciente</th>
                <th className="px-3 py-2">Tipo</th>
                <th className="px-3 py-2">Emisión</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {recetas.map((receta) => (
                <tr key={receta.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-3 py-2 font-mono text-xs text-slate-700">
                    {receta.folioLibro ?? '—'}
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-semibold text-slate-900">{receta.clienteNombre}</p>
                    <p className="text-xs text-slate-500">{receta.clienteRut}</p>
                  </td>
                  <td className="px-3 py-2 text-slate-700">{receta.tipoUso}</td>
                  <td className="px-3 py-2 text-slate-700">
                    {formatoFecha(receta.fechaEmision)}
                  </td>
                  <td className="px-3 py-2">
                    <span className="chip bg-slate-100 text-slate-700 ring-slate-200">
                      {receta.estado}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      className="text-xs font-semibold text-brand-700 hover:underline"
                      onClick={() => setDetalle(receta)}
                    >
                      Ver
                    </button>
                    <button
                      type="button"
                      className="ml-3 text-xs font-semibold text-slate-600 hover:underline"
                      onClick={() =>
                        setFichaDe({ id: receta.clienteId, nombre: receta.clienteNombre ?? '' })
                      }
                    >
                      Ficha
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        abierto={fichaDe !== null}
        titulo="Ficha clínica"
        onCerrar={() => setFichaDe(null)}
        ancho="completo"
      >
        {fichaDe ? (
          <FichaClinicaPage
            clienteId={fichaDe.id}
            clienteNombre={fichaDe.nombre}
            onCerrar={() => setFichaDe(null)}
            onEmitirReceta={(atencion) => {
              setFichaDe(null)
              setCliente({
                id: atencion.clienteId,
                rut: atencion.clienteRut,
                rutFormateado: atencion.clienteRut,
                nombreCompleto: atencion.clienteNombre,
                telefonoWhatsapp: null,
              })
              setRecetaNueva(recetaDesdeAtencion(atencion))
              setErrorFormulario(null)
              setModalAbierto(true)
            }}
          />
        ) : null}
      </Modal>

      <Modal
        abierto={detalle !== null}
        titulo={`Comprobante folio ${detalle?.folioLibro ?? ''}`}
        onCerrar={() => setDetalle(null)}
      >
        {detalle && (
          <div className="grid gap-4">
            <RecetaComprobante receta={detalle} />
            <p className="text-xs text-slate-400">
              Registrada el {formatoFechaHora(detalle.creadoEn)}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="boton-secundario" onClick={() => setDetalle(null)}>
                Cerrar
              </button>
              <button type="button" className="boton-primario" onClick={() => window.print()}>
                Imprimir
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal abierto={modalAbierto} titulo="Ingresar receta" onCerrar={cerrar} ancho="completo">
        <div className="grid gap-4">
          <BuscadorCliente cliente={cliente} onSeleccionar={seleccionarCliente} />

          {cliente && (
            <RecetaForm
              clienteId={cliente.id}
              recetaExistente={null}
              recetasDisponibles={[]}
              onCambiar={() => undefined}
              recetaNueva={recetaNueva}
              onRecetaNueva={setRecetaNueva}
            />
          )}

          {errorFormulario && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorFormulario}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" className="boton-secundario" onClick={cerrar}>
              Cancelar
            </button>
            <button
              type="button"
              className="boton-primario"
              onClick={guardar}
              disabled={guardando || !cliente || !recetaNueva}
            >
              {guardando ? 'Emitiendo…' : 'Emitir receta'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default RecetasTecnologoPage
