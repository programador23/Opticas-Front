import { useCallback, useEffect, useState } from 'react'
import { Cargando, MensajeError, MensajeVacio } from '../components/Comunes'
import { formatoFechaHora } from '../lib/formato'
import type { Auditoria } from '../lib/tipos'
import { listarAuditoria } from '../services/apiAuditoria'

const RECURSOS = ['clientes', 'recetas', 'libro-recetas', 'ordenes', 'usuarios', 'profesionales', 'sesion']

const AuditoriaPage = () => {
  const [filtros, setFiltros] = useState({
    recurso: '',
    recursoId: '',
    email: '',
    resultado: '',
    desde: '',
    hasta: '',
  })
  const [pagina, setPagina] = useState(0)
  const [filas, setFilas] = useState<Auditoria[]>([])
  const [total, setTotal] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    listarAuditoria({
      recurso: filtros.recurso || undefined,
      recursoId: filtros.recursoId ? Number(filtros.recursoId) : undefined,
      email: filtros.email || undefined,
      resultado: filtros.resultado || undefined,
      desde: filtros.desde || undefined,
      hasta: filtros.hasta || undefined,
      pagina,
      tamano: 50,
    })
      .then((respuesta) => {
        setFilas(respuesta.contenido)
        setTotal(respuesta.totalElementos)
        setTotalPaginas(respuesta.totalPaginas)
      })
      .catch(setError)
      .finally(() => setCargando(false))
  }, [filtros, pagina])

  useEffect(cargar, [cargar])

  const cambiar = (campo: keyof typeof filtros, valor: string) => {
    setFiltros((previo) => ({ ...previo, [campo]: valor }))
    setPagina(0)
  }

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">Cumplimiento</p>
          <h1 className="text-2xl font-semibold text-slate-900">Auditoría de accesos</h1>
          <p className="mt-1 text-sm text-slate-500">
            Registro inmutable de quién accedió a datos personales. {total} registros.
          </p>
        </div>
      </header>

      <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-slate-600">Recurso</span>
          <select
            className="campo"
            value={filtros.recurso}
            onChange={(evento) => cambiar('recurso', evento.target.value)}
          >
            <option value="">Todos</option>
            {RECURSOS.map((recurso) => (
              <option key={recurso} value={recurso}>
                {recurso}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-slate-600">ID recurso</span>
          <input
            className="campo"
            inputMode="numeric"
            value={filtros.recursoId}
            onChange={(evento) => cambiar('recursoId', evento.target.value.replace(/\D/g, ''))}
            placeholder="Ej: 42"
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-slate-600">Usuario</span>
          <input
            className="campo"
            value={filtros.email}
            onChange={(evento) => cambiar('email', evento.target.value)}
            placeholder="correo@optica.cl"
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-slate-600">Resultado</span>
          <select
            className="campo"
            value={filtros.resultado}
            onChange={(evento) => cambiar('resultado', evento.target.value)}
          >
            <option value="">Todos</option>
            <option value="OK">OK</option>
            <option value="DENEGADO">Denegado</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-slate-600">Desde</span>
          <input
            type="date"
            className="campo"
            value={filtros.desde}
            onChange={(evento) => cambiar('desde', evento.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-slate-600">Hasta</span>
          <input
            type="date"
            className="campo"
            value={filtros.hasta}
            onChange={(evento) => cambiar('hasta', evento.target.value)}
          />
        </label>
      </section>

      {error ? <MensajeError error={error} /> : null}

      {cargando ? (
        <Cargando />
      ) : filas.length === 0 ? (
        <MensajeVacio>No hay registros de auditoría para los filtros aplicados.</MensajeVacio>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3">Óptica</th>
                <th className="px-4 py-3">Recurso</th>
                <th className="px-4 py-3">Acción</th>
                <th className="px-4 py-3">Resultado</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">Agente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filas.map((fila) => (
                <tr key={fila.id} className={fila.resultado === 'DENEGADO' ? 'bg-rose-50/60' : undefined}>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {formatoFechaHora(fila.ocurridoEn)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{fila.usuarioEmail}</p>
                    <p className="text-xs text-slate-500">{fila.usuarioRol}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{fila.opticaNombre ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {fila.recurso}
                    {fila.recursoId ? ` #${fila.recursoId}` : ''}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{fila.accion}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        fila.resultado === 'DENEGADO'
                          ? 'rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700'
                          : 'rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700'
                      }
                    >
                      {fila.resultado}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">{fila.ip ?? '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">{fila.agente ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPaginas > 1 ? (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>
            Página {pagina + 1} de {totalPaginas}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className="boton-secundario"
              disabled={pagina === 0}
              onClick={() => setPagina((actual) => Math.max(0, actual - 1))}
            >
              Anterior
            </button>
            <button
              type="button"
              className="boton-secundario"
              disabled={pagina + 1 >= totalPaginas}
              onClick={() => setPagina((actual) => actual + 1)}
            >
              Siguiente
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default AuditoriaPage
