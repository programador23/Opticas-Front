import { useRef, useState } from 'react'
import { Aviso, BotonCargando, Modal } from './Comunes'
import { IconoBasura } from './Iconos'
import { ErrorApi } from '../services/clienteHttp'
import {
  confirmarImportacion,
  descargarPlantillaClientes,
  previsualizarImportacion,
  type ResumenImportacion,
} from '../services/apiMiOptica'

/**
 * Importacion de clientes desde Excel en dos pasos: primero se valida y se
 * muestra el resumen, y solo si el archivo esta limpio se escribe en la base.
 */
const ImportarClientes = () => {
  const entrada = useRef<HTMLInputElement>(null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [resumen, setResumen] = useState<ResumenImportacion | null>(null)
  const [validando, setValidando] = useState(false)
  const [importando, setImportando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState(false)

  const limpiar = () => {
    setArchivo(null)
    setResumen(null)
    setError(null)
    if (entrada.current) entrada.current.value = ''
  }

  const elegir = async (seleccionado: File | null) => {
    setError(null)
    setResultado(null)
    setResumen(null)
    if (!seleccionado) {
      setArchivo(null)
      return
    }
    if (!/\.(xlsx|xls)$/i.test(seleccionado.name)) {
      setError('El archivo debe ser una planilla .xlsx o .xls.')
      return
    }
    if (seleccionado.size > 5 * 1024 * 1024) {
      setError('El archivo no puede superar los 5 MB.')
      return
    }
    setArchivo(seleccionado)
    setValidando(true)
    try {
      setResumen(await previsualizarImportacion(seleccionado))
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible leer el archivo')
    } finally {
      setValidando(false)
    }
  }

  const importar = async () => {
    if (!archivo) return
    setConfirmar(false)
    setImportando(true)
    setError(null)
    try {
      const creados = await confirmarImportacion(archivo)
      setResultado(
        `Se importaron ${creados.creados} cliente(s).` +
          (creados.omitidos > 0 ? ` Se omitieron ${creados.omitidos} que ya existían.` : ''),
      )
      limpiar()
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex.mensaje : 'No fue posible importar los clientes')
    } finally {
      setImportando(false)
    }
  }

  const puedeImportar = resumen !== null && resumen.conErrores === 0 && resumen.listos > 0

  return (
    <section className="tarjeta rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Importar clientes desde Excel</h2>
          <p className="mt-1 max-w-xl text-xs text-slate-500">
            Sube una planilla con las columnas RUT y Nombre. Se valida cada fila antes de escribir:
            si alguna tiene un RUT inválido o un correo mal escrito, no se importa nada.
          </p>
        </div>
        <button
          type="button"
          className="boton-secundario"
          onClick={() => void descargarPlantillaClientes()}
        >
          Descargar plantilla
        </button>
      </div>

      <div className="mt-4 grid gap-3">
        <input
          ref={entrada}
          type="file"
          accept=".xlsx,.xls"
          className="block w-full cursor-pointer rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-6 text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white hover:border-slate-400"
          onChange={(evento) => void elegir(evento.target.files?.[0] ?? null)}
          disabled={validando || importando}
        />

        {validando && <p className="text-xs text-slate-500">Validando el archivo…</p>}
        {error && <Aviso tipo="alerta">{error}</Aviso>}
        {resultado && <Aviso tipo="exito">{resultado}</Aviso>}

        {resumen && (
          <div className="grid gap-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  Listos
                </p>
                <p className="text-lg font-bold text-emerald-900">{resumen.listos}</p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                  Ya existen
                </p>
                <p className="text-lg font-bold text-amber-900">{resumen.yaExisten}</p>
              </div>
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                  Con errores
                </p>
                <p className="text-lg font-bold text-rose-900">{resumen.conErrores}</p>
              </div>
            </div>

            {resumen.errores.length > 0 && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
                <p className="text-xs font-semibold text-rose-900">
                  Corrige estas filas antes de importar:
                </p>
                <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs text-rose-800">
                  {resumen.errores.map((fila, indice) => (
                    <li key={`${fila.numeroFila}-${indice}`}>
                      <span className="font-semibold">Fila {fila.numeroFila}</span>
                      {fila.columna !== '-' && ` · ${fila.columna}`}: {fila.mensaje}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {resumen.muestraListos.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Fila</th>
                      <th>RUT</th>
                      <th>Nombre</th>
                      <th>Teléfono</th>
                      <th>Email</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumen.muestraListos.map((fila) => (
                      <tr key={fila.fila}>
                        <td className="text-slate-500">{fila.fila}</td>
                        <td className="font-mono text-xs">{fila.rut}</td>
                        <td>{fila.nombreCompleto}</td>
                        <td>{fila.telefono ?? '—'}</td>
                        <td>{fila.email ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="boton-secundario" onClick={limpiar}>
                <IconoBasura className="h-4 w-4" />
                Descartar
              </button>
              <BotonCargando
                cargando={importando}
                texto={`Importar ${resumen.listos} cliente(s)`}
                textoCargando="Importando…"
                disabled={!puedeImportar}
                onClick={() => setConfirmar(true)}
              />
            </div>
          </div>
        )}
      </div>

      <Modal
        abierto={confirmar}
        titulo="Confirmar importación"
        onCerrar={() => setConfirmar(false)}
      >
        <div className="grid gap-4">
          <p className="text-sm text-slate-700">
            Se crearán <strong>{resumen?.listos ?? 0}</strong> clientes en tu óptica.
            {resumen && resumen.yaExisten > 0 && (
              <>
                {' '}
                Los {resumen.yaExisten} que ya existen se omitirán sin modificar sus datos.
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => setConfirmar(false)}
            >
              Cancelar
            </button>
            <button type="button" className="boton-primario" onClick={() => void importar()}>
              Importar
            </button>
          </div>
        </div>
      </Modal>
    </section>
  )
}

export default ImportarClientes
