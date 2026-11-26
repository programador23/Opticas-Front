import { useCallback, useEffect, useState } from 'react'
import { Aviso, Cargando, MensajeError, MensajeVacio, Modal } from '../components/Comunes'
import { formatoFecha, formatoFechaHora } from '../lib/formato'
import type { Receta } from '../lib/tipos'
import { anularReceta, exportarLibroRecetas, libroRecetas } from '../services/apiOptica'
import { guardarArchivo, ErrorApi } from '../services/clienteHttp'

const RecetaComprobante = ({ receta }: { receta: Receta }) => (
  <div className="comprobante rounded-xl border border-slate-300 bg-white p-6">
    <div className="text-center">
      <h3 className="text-base font-bold uppercase tracking-wide">Libro de Recetas</h3>
      <p className="text-xs text-slate-500">D.S. N° 4 de 1985 — MINSAL</p>
      <p className="mt-1 text-2xl font-bold">Folio {receta.folioLibro ?? '—'}</p>
    </div>
    <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
      <div>
        <dt className="text-xs uppercase text-slate-500">Paciente</dt>
        <dd className="font-semibold">{receta.clienteNombre}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">RUT</dt>
        <dd className="font-semibold">{receta.clienteRut}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Emisión</dt>
        <dd>{formatoFecha(receta.fechaEmision)}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Despacho</dt>
        <dd>{formatoFecha(receta.fechaDespacho)}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Profesional</dt>
        <dd>{receta.profesionalNombre}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-slate-500">Tipo de uso</dt>
        <dd>{receta.tipoUso}</dd>
      </div>
    </dl>

    <table className="mt-4 w-full border-collapse text-center text-sm">
      <thead>
        <tr className="bg-slate-100 text-xs uppercase text-slate-600">
          <th className="border border-slate-300 px-1 py-1" />
          <th className="border border-slate-300 px-1 py-1">Esfera</th>
          <th className="border border-slate-300 px-1 py-1">Cilindro</th>
          <th className="border border-slate-300 px-1 py-1">Eje</th>
          <th className="border border-slate-300 px-1 py-1">Adición</th>
          <th className="border border-slate-300 px-1 py-1">DP</th>
          <th className="border border-slate-300 px-1 py-1">Altura</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th className="border border-slate-300 px-1 py-1 text-left">OD</th>
          <td className="border border-slate-300 px-1 py-1">{receta.odEsfera ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odCilindro ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odEje ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odAdicion ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odDp ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.odAltura ?? '—'}</td>
        </tr>
        <tr>
          <th className="border border-slate-300 px-1 py-1 text-left">OI</th>
          <td className="border border-slate-300 px-1 py-1">{receta.oiEsfera ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiCilindro ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiEje ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiAdicion ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiDp ?? '—'}</td>
          <td className="border border-slate-300 px-1 py-1">{receta.oiAltura ?? '—'}</td>
        </tr>
      </tbody>
    </table>

    <p className="mt-4 text-center text-xs text-slate-500">
      Estado: {receta.estado}
      {receta.motivoAnulacion ? ` — Motivo: ${receta.motivoAnulacion}` : ''}
    </p>
  </div>
)

const LibroRecetasPage = () => {
  const [filtros, setFiltros] = useState({ folio: '', texto: '', desde: '', hasta: '' })
  const [pagina, setPagina] = useState(0)
  const [recetas, setRecetas] = useState<Receta[]>([])
  const [total, setTotal] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [detalle, setDetalle] = useState<Receta | null>(null)
  const [anulando, setAnulando] = useState<Receta | null>(null)
  const [motivo, setMotivo] = useState('')
  const [errorAnular, setErrorAnular] = useState<string | null>(null)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    libroRecetas({
      folio: filtros.folio ? Number(filtros.folio) : null,
      texto: filtros.texto || undefined,
      desde: filtros.desde || undefined,
      hasta: filtros.hasta || undefined,
      pagina,
      tamano: 15,
    })
      .then((respuesta) => {
        setRecetas(respuesta.contenido)
        setTotal(respuesta.totalElementos)
        setTotalPaginas(respuesta.totalPaginas)
      })
      .catch(setError)
      .finally(() => setCargando(false))
  }, [filtros, pagina])

  useEffect(cargar, [cargar])

  const exportar = async (formato: 'pdf' | 'excel') => {
    setError(null)
    try {
      const { blob, nombre } = await exportarLibroRecetas(formato, {
        folio: filtros.folio ? Number(filtros.folio) : null,
        texto: filtros.texto || undefined,
        desde: filtros.desde || undefined,
        hasta: filtros.hasta || undefined,
      })
      guardarArchivo(blob, nombre)
      setAviso(`Exportación ${formato.toUpperCase()} generada.`)
    } catch (ex) {
      setError(ex)
    }
  }

  const confirmarAnulacion = async () => {
    if (!anulando) return
    setErrorAnular(null)
    try {
      await anularReceta(anulando.id, motivo)
      setAviso(`Receta folio ${anulando.folioLibro} anulada. El folio no se reutiliza.`)
      setAnulando(null)
      setMotivo('')
      cargar()
    } catch (ex) {
      setErrorAnular(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible anular la receta')
    }
  }

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Libro de Recetas MINSAL</h1>
          <p className="text-sm text-slate-500">
            Registro obligatorio con folio correlativo por óptica. {total} registros.
          </p>
        </div>
        <div className="no-imprimir flex gap-2">
          <button type="button" className="boton-secundario" onClick={() => void exportar('pdf')}>
            Exportar PDF
          </button>
          <button type="button" className="boton-secundario" onClick={() => void exportar('excel')}>
            Exportar Excel
          </button>
        </div>
      </header>

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
      {error != null && <MensajeError error={error} onReintentar={cargar} />}

      <section className="tarjeta no-imprimir p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="etiqueta">Folio</label>
            <input
              className="campo"
              type="number"
              value={filtros.folio}
              onChange={(evento) => {
                setPagina(0)
                setFiltros({ ...filtros, folio: evento.target.value })
              }}
            />
          </div>
          <div className="lg:col-span-2">
            <label className="etiqueta">Paciente o RUT</label>
            <input
              className="campo"
              value={filtros.texto}
              onChange={(evento) => {
                setPagina(0)
                setFiltros({ ...filtros, texto: evento.target.value })
              }}
            />
          </div>
          <div>
            <label className="etiqueta">Desde</label>
            <input
              className="campo"
              type="date"
              value={filtros.desde}
              onChange={(evento) => {
                setPagina(0)
                setFiltros({ ...filtros, desde: evento.target.value })
              }}
            />
          </div>
          <div>
            <label className="etiqueta">Hasta</label>
            <input
              className="campo"
              type="date"
              value={filtros.hasta}
              onChange={(evento) => {
                setPagina(0)
                setFiltros({ ...filtros, hasta: evento.target.value })
              }}
            />
          </div>
        </div>
      </section>

      {cargando && <Cargando />}
      {!cargando && recetas.length === 0 && (
        <MensajeVacio>No hay recetas registradas con los filtros aplicados.</MensajeVacio>
      )}

      {!cargando && recetas.length > 0 && (
        <section className="tarjeta overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Folio</th>
                <th>Paciente</th>
                <th>RUT</th>
                <th>Emisión</th>
                <th>Tipo</th>
                <th>Profesional</th>
                <th>Estado</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {recetas.map((receta) => (
                <tr key={receta.id}>
                  <td className="font-bold">{receta.folioLibro}</td>
                  <td>{receta.clienteNombre}</td>
                  <td className="text-slate-500">{receta.clienteRut}</td>
                  <td>{formatoFecha(receta.fechaEmision)}</td>
                  <td className="text-xs">{receta.tipoUso}</td>
                  <td className="text-xs">{receta.profesionalNombre}</td>
                  <td>
                    <span
                      className={`chip ${
                        receta.estado === 'ANULADA'
                          ? 'bg-rose-100 text-rose-700 ring-rose-200'
                          : 'bg-emerald-100 text-emerald-800 ring-emerald-200'
                      }`}
                    >
                      {receta.estado}
                    </span>
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="mr-2 text-xs font-semibold text-marca-700 hover:underline"
                      onClick={() => setDetalle(receta)}
                    >
                      Ver
                    </button>
                    {receta.estado === 'VIGENTE' && (
                      <button
                        type="button"
                        className="text-xs font-semibold text-rose-600 hover:underline"
                        onClick={() => {
                          setAnulando(receta)
                          setMotivo('')
                          setErrorAnular(null)
                        }}
                      >
                        Anular
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {totalPaginas > 1 && (
        <div className="no-imprimir flex items-center justify-center gap-3">
          <button
            type="button"
            className="boton-secundario"
            disabled={pagina === 0}
            onClick={() => setPagina((actual) => Math.max(0, actual - 1))}
          >
            Anterior
          </button>
          <span className="text-sm text-slate-600">
            Página {pagina + 1} de {totalPaginas}
          </span>
          <button
            type="button"
            className="boton-secundario"
            disabled={pagina + 1 >= totalPaginas}
            onClick={() => setPagina((actual) => actual + 1)}
          >
            Siguiente
          </button>
        </div>
      )}

      <Modal
        abierto={detalle !== null}
        titulo={`Comprobante folio ${detalle?.folioLibro ?? ''}`}
        onCerrar={() => setDetalle(null)}
      >
        {detalle && (
          <div className="grid gap-4">
            <RecetaComprobante receta={detalle} />
            <p className="text-xs text-slate-400">Registrada el {formatoFechaHora(detalle.creadoEn)}</p>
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

      <Modal
        abierto={anulando !== null}
        titulo={`Anular receta folio ${anulando?.folioLibro ?? ''}`}
        onCerrar={() => setAnulando(null)}
      >
        <div className="grid gap-3">
          <p className="text-sm text-slate-600">
            La anulación conserva el folio y el registro histórico. Indique el motivo escrito.
          </p>
          {errorAnular && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorAnular}
            </p>
          )}
          <textarea
            className="campo min-h-[100px]"
            value={motivo}
            onChange={(evento) => setMotivo(evento.target.value)}
            placeholder="Motivo de la anulación"
          />
          <div className="flex justify-end gap-2">
            <button type="button" className="boton-secundario" onClick={() => setAnulando(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="boton-peligro"
              disabled={!motivo.trim()}
              onClick={confirmarAnulacion}
            >
              Anular receta
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default LibroRecetasPage
