import { useCallback, useEffect, useState } from 'react'
import { Aviso, BotonCargando, Cargando, MensajeError } from './Comunes'
import { formatoFecha } from '../lib/formato'
import {
  actualizarInterruptoresTributarios,
  descargarFolios,
  guardarDatosTributarios,
  obtenerEstadoTributario,
  probarEmisionBoletas,
  quitarCertificado,
  subirCertificado,
  type EstadoTributario,
} from '../services/apiDte'
import { ErrorApi } from '../services/clienteHttp'
import { guardarImpresionAutomatica, impresionAutomaticaActiva } from '../lib/ticket'

const vacio = {
  razonSocial: '',
  giroSii: '',
  acteco: 0,
  codigoSucursal: 1,
  direccion: '',
  comuna: '',
  boletasCertificadas: false,
  boletasHabilitadas: false,
  comprobanteHabilitado: false,
}

/**
 * Configuracion tributaria de la optica: datos del emisor, certificado digital
 * y folios del SII. Sin esto la optica opera igual, pero no puede emitir
 * boletas electronicas.
 */
const ConfiguracionTributaria = () => {
  const [estado, setEstado] = useState<EstadoTributario | null>(null)
  const [formulario, setFormulario] = useState(vacio)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  const [archivo, setArchivo] = useState<File | null>(null)
  const [clave, setClave] = useState('')
  const [subiendo, setSubiendo] = useState(false)
  const [errorCertificado, setErrorCertificado] = useState<string | null>(null)

  const [descargandoFolios, setDescargandoFolios] = useState(false)
  const [errorFolios, setErrorFolios] = useState<string | null>(null)
  const [cantidadFolios, setCantidadFolios] = useState(100)
  // 39 = boletas, 61 = notas de credito (necesarias para anular).
  const [tipoCaf, setTipoCaf] = useState(39)

  const [probando, setProbando] = useState(false)
  const [errorPrueba, setErrorPrueba] = useState<string | null>(null)

  const [imprimirAlEmitir, setImprimirAlEmitir] = useState(impresionAutomaticaActiva)

  // El modulo de boletas electronicas depende de un plan pagado: la prueba de
  // 14 dias no incluye facturacion electronica porque consume folios del SII y
  // cuota de SimpleAPI. El comprobante no fiscal y la impresion al cobrar no
  // dependen del plan.
  const sinPlan = estado != null && !estado.planPagado

  /**
   * Hay al menos un documento activo (boleta o comprobante). Sin ninguno no
   * hay nada que imprimir al cobrar, asi que ese interruptor queda apagado.
   */
  const hayDocumentoActivo =
    formulario.boletasHabilitadas || formulario.comprobanteHabilitado

  /**
   * Sincroniza "Imprimir al cobrar" con los documentos activos.
   *
   * <p>Si no queda ningun documento activo se apaga; si se activa alguno y
   * estaba apagado, se vuelve a encender solo. Se guarda en el equipo para que
   * el meson lo respete al cobrar.
   */
  const sincronizarImpresion = (hayActivo: boolean) => {
    if (!hayActivo) {
      setImprimirAlEmitir(false)
      guardarImpresionAutomatica(false)
      return
    }
    if (!imprimirAlEmitir) {
      setImprimirAlEmitir(true)
      guardarImpresionAutomatica(true)
    }
  }

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    obtenerEstadoTributario()
      .then((datos) => {
        setEstado(datos)
        if (datos.datos) {
          setFormulario({
            razonSocial: datos.datos.razonSocial,
            giroSii: datos.datos.giroSii,
            acteco: datos.datos.acteco,
            codigoSucursal: datos.datos.codigoSucursal,
            direccion: datos.datos.direccion,
            comuna: datos.datos.comuna,
            boletasCertificadas: datos.datos.boletasCertificadas,
            boletasHabilitadas: datos.datos.boletasHabilitadas,
            comprobanteHabilitado: datos.datos.comprobanteHabilitado,
          })
          // Al cargar, si no hay ningun documento activo la impresion al
          // cobrar no tiene sentido y queda apagada.
          if (!datos.datos.boletasHabilitadas && !datos.datos.comprobanteHabilitado) {
            setImprimirAlEmitir(false)
            guardarImpresionAutomatica(false)
          }
        }
      })
      .catch(setError)
      .finally(() => setCargando(false))
  }, [])

  useEffect(cargar, [cargar])

  const cambiar = <K extends keyof typeof vacio>(campo: K, valor: (typeof vacio)[K]) =>
    setFormulario((actual) => ({ ...actual, [campo]: valor }))

  /**
   * El interruptor guarda al instante: es un switch, no un campo de formulario.
   * Si esperara al boton Guardar, apagarlo no surtiria efecto hasta despues y
   * el meson seguiria ofreciendo la boleta.
   */
  const alternarBoletas = async () => {
    if (sinPlan) return
    const nuevo = !formulario.boletasHabilitadas
    setFormulario((actual) => ({ ...actual, boletasHabilitadas: nuevo }))
    setErrorFormulario(null)
    setAviso(null)
    try {
      const actualizado = await actualizarInterruptoresTributarios({
        boletasHabilitadas: nuevo,
      })
      setEstado(actualizado)
      sincronizarImpresion(nuevo || formulario.comprobanteHabilitado)
      setAviso(
        nuevo
          ? 'Boletas electrónicas activadas. Se emiten al pagar el total de la venta.'
          : 'Boletas electrónicas desactivadas.',
      )
    } catch (ex) {
      setFormulario((actual) => ({ ...actual, boletasHabilitadas: !nuevo }))
      setErrorFormulario(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible cambiar el estado',
      )
    }
  }

  /**
   * Interruptor del comprobante de venta no fiscal.
   *
   * <p>Guarda al instante, igual que el de boletas: el meson lo consulta al
   * cobrar y un cambio pendiente de "Guardar" no surtiria efecto.
   *
   * <p>Convive con la boleta electronica: la boleta respalda la venta pagada
   * completa y el comprobante respalda los abonos parciales, que no pueden
   * emitir boleta porque el SII exige el total pagado.
   */
  const alternarComprobante = async () => {
    const nuevo = !formulario.comprobanteHabilitado
    setFormulario((actual) => ({ ...actual, comprobanteHabilitado: nuevo }))
    setErrorFormulario(null)
    setAviso(null)
    try {
      const actualizado = await actualizarInterruptoresTributarios({
        comprobanteHabilitado: nuevo,
      })
      setEstado(actualizado)
      sincronizarImpresion(formulario.boletasHabilitadas || nuevo)
      setAviso(
        nuevo
          ? 'Comprobante de venta no fiscal activado. Se imprime en los abonos parciales.'
          : 'Comprobante de venta no fiscal desactivado.',
      )
    } catch (ex) {
      setFormulario((actual) => ({ ...actual, comprobanteHabilitado: !nuevo }))
      setErrorFormulario(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible cambiar el estado',
      )
    }
  }

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setErrorFormulario(null)
    setAviso(null)
    if (!formulario.razonSocial.trim() || !formulario.giroSii.trim()) {
      setErrorFormulario('Complete la razón social y el giro del SII')
      return
    }
    if (!formulario.acteco || formulario.acteco <= 0) {
      setErrorFormulario('El código de actividad económica debe ser un número positivo')
      return
    }
    setGuardando(true)
    try {
      const actualizado = await guardarDatosTributarios(formulario)
      setEstado(actualizado)
      setAviso('Datos tributarios guardados.')
    } catch (ex) {
      setErrorFormulario(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible guardar los datos tributarios',
      )
    } finally {
      setGuardando(false)
    }
  }

  const subir = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setErrorCertificado(null)
    setAviso(null)
    if (!archivo) {
      setErrorCertificado('Seleccione el archivo .pfx del certificado')
      return
    }
    if (!clave.trim()) {
      setErrorCertificado('Escriba la contraseña del certificado')
      return
    }
    setSubiendo(true)
    try {
      const actualizado = await subirCertificado(archivo, clave)
      setEstado(actualizado)
      setArchivo(null)
      setClave('')
      setAviso('Certificado cargado correctamente.')
    } catch (ex) {
      setErrorCertificado(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible cargar el certificado',
      )
    } finally {
      setSubiendo(false)
    }
  }

  const quitar = async () => {
    setErrorCertificado(null)
    setAviso(null)
    try {
      const actualizado = await quitarCertificado()
      setEstado(actualizado)
      setAviso('Certificado eliminado.')
    } catch (ex) {
      setErrorCertificado(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible quitar el certificado',
      )
    }
  }

  const descargarCaf = async () => {
    setErrorFolios(null)
    setAviso(null)
    setDescargandoFolios(true)
    try {
      const actualizado = await descargarFolios(cantidadFolios, tipoCaf)
      setEstado(actualizado)
      setAviso(
        tipoCaf === 61
          ? 'Folios de nota de crédito descargados. Ya puede anular boletas.'
          : 'Folios descargados del SII.',
      )
    } catch (ex) {
      setErrorFolios(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible descargar los folios',
      )
    } finally {
      setDescargandoFolios(false)
    }
  }

  const ejecutarPrueba = async () => {
    setErrorPrueba(null)
    setAviso(null)
    setProbando(true)
    try {
      const actualizado = await probarEmisionBoletas()
      setEstado(actualizado)
      if (actualizado.datos?.boletasVerificadas) {
        setAviso('El SII aceptó la boleta de prueba. Las boletas quedan habilitadas.')
      } else {
        setErrorPrueba(
          actualizado.datos?.pruebaMensaje ?? 'El SII no aceptó la boleta de prueba.',
        )
      }
    } catch (ex) {
      setErrorPrueba(
        ex instanceof ErrorApi ? ex.mensaje : 'No fue posible ejecutar la prueba',
      )
    } finally {
      setProbando(false)
    }
  }

  if (cargando) return <Cargando texto="Cargando configuración tributaria…" />
  if (error != null) return <MensajeError error={error} onReintentar={cargar} />

  const certificado = estado?.certificado
  const folios = estado?.folios
  const foliosNotaCredito = estado?.foliosNotaCredito
  const datos = estado?.datos

  return (
    <section className="tarjeta rounded-2xl p-5">
      <h2 className="mb-1 text-base font-semibold text-slate-900">Boletas electrónicas</h2>
      <p className="mb-4 text-xs text-slate-500">
        Cada óptica emite con su propio RUT y certificado ante el SII. Sin esta configuración
        el sistema opera normalmente, pero no puede emitir boletas.
      </p>

      {sinPlan && (
        <Aviso tipo="alerta">
          <strong>Necesitas un plan activo.</strong> La facturación electrónica no está
          incluida en la prueba gratuita de 14 días, porque consume folios del SII y cuota de
          SimpleAPI. Activa tu plan para configurar y emitir boletas.
        </Aviso>
      )}

      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}

      {/* El comprobante no fiscal es la opcion gratuita: no depende del plan. */}
      <div className="mb-4 flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            Comprobante de venta no fiscal
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Imprime un respaldo interno de la venta, sin validez tributaria. Es la opción que
            no requiere plan ni configuración del SII.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Convive con la boleta electrónica: la boleta respalda la venta pagada completa y
            el comprobante respalda los abonos parciales, que no pueden emitir boleta.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={formulario.comprobanteHabilitado}
          aria-label="Imprimir comprobante de venta no fiscal"
          onClick={() => void alternarComprobante()}
          className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
            formulario.comprobanteHabilitado ? 'bg-brand-700' : 'bg-slate-300'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              formulario.comprobanteHabilitado ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {!formulario.boletasHabilitadas && !formulario.comprobanteHabilitado && (
        <Aviso tipo="alerta">
          <strong>No se imprimirá ningún documento.</strong> Active la boleta electrónica o
          el comprobante no fiscal: el cliente necesita un respaldo de la venta.
        </Aviso>
      )}

      {/* Imprimir al cobrar no depende del plan: sirve tambien para el
          comprobante no fiscal, que es la opcion gratuita. */}
      <div className="mt-4 flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">Imprimir al cobrar</p>
          <p className="mt-0.5 text-xs text-slate-500">
            Envía el ticket a la impresora apenas se confirma la venta: la boleta electrónica
            o el comprobante no fiscal, según corresponda. Se guarda en este equipo, no en la
            óptica.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Abre el diálogo de impresión del navegador. Para imprimir directo a la térmica,
            sin diálogo, abra la aplicación con Imprimir-Boletas.cmd y deje la térmica como
            impresora predeterminada.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={imprimirAlEmitir && hayDocumentoActivo}
          aria-label="Imprimir el ticket al cobrar"
          disabled={!hayDocumentoActivo}
          title={
            hayDocumentoActivo
              ? undefined
              : 'Active la boleta electrónica o el comprobante no fiscal para imprimir al cobrar'
          }
          onClick={() => {
            if (!hayDocumentoActivo) return
            const nuevo = !imprimirAlEmitir
            setImprimirAlEmitir(nuevo)
            guardarImpresionAutomatica(nuevo)
          }}
          className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
            hayDocumentoActivo ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
          } ${imprimirAlEmitir && hayDocumentoActivo ? 'bg-brand-700' : 'bg-slate-300'}`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              imprimirAlEmitir && hayDocumentoActivo ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      <div
        className={sinPlan ? 'pointer-events-none select-none opacity-40' : undefined}
        aria-hidden={sinPlan || undefined}
      >
      <div className="mb-4 flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">Emitir boletas electrónicas</p>
          <p className="mt-0.5 text-xs text-slate-500">
            Al activarlo, el mesón emite la boleta cuando la venta se paga completa. Si lo
            desactivas, el sistema sigue operando con el comprobante interno y no consume
            folios del SII.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={formulario.boletasHabilitadas}
          aria-label="Emitir boletas electrónicas"
          disabled={sinPlan}
          onClick={() => void alternarBoletas()}
          className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
            sinPlan ? 'cursor-not-allowed' : 'cursor-pointer'
          } ${formulario.boletasHabilitadas ? 'bg-brand-700' : 'bg-slate-300'}`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              formulario.boletasHabilitadas ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {!formulario.boletasHabilitadas && (
        <Aviso tipo="alerta">
          Las boletas electrónicas están desactivadas. Active el interruptor para habilitar
          los datos tributarios, el certificado y los folios.
        </Aviso>
      )}

      <fieldset
        disabled={!formulario.boletasHabilitadas}
        className={`mt-4 grid gap-4 transition-opacity ${
          formulario.boletasHabilitadas ? '' : 'pointer-events-none opacity-50'
        }`}
      >
      {estado && !estado.puedeEmitir && (
        <Aviso tipo="alerta">
          <strong>No se puede emitir todavía:</strong> {estado.motivo}
        </Aviso>
      )}
      {estado?.puedeEmitir && (
        <Aviso tipo="exito">
          <strong>Boletas aprobadas.</strong> El SII aceptó la prueba de emisión
          {datos?.verificadoEn && ` el ${formatoFecha(datos.verificadoEn.slice(0, 10))}`}.
          Quedan {folios?.disponibles ?? 0} folios disponibles.
        </Aviso>
      )}

      <form className="mt-4 grid gap-4" onSubmit={guardar}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="etiqueta" htmlFor="tri-razon">
              Razón social
            </label>
            <input
              id="tri-razon"
              className="campo"
              maxLength={150}
              value={formulario.razonSocial}
              onChange={(evento) => cambiar('razonSocial', evento.target.value)}
              placeholder="Óptica Visión Clara SpA"
            />
          </div>
          <div>
            <label className="etiqueta" htmlFor="tri-giro">
              Giro del SII
            </label>
            <input
              id="tri-giro"
              className="campo"
              maxLength={200}
              value={formulario.giroSii}
              onChange={(evento) => cambiar('giroSii', evento.target.value)}
              placeholder="Venta al por menor de artículos ópticos"
            />
          </div>
          <div>
            <label className="etiqueta" htmlFor="tri-acteco">
              Código de actividad económica
            </label>
            <input
              id="tri-acteco"
              type="number"
              className="campo"
              min={1}
              value={formulario.acteco || ''}
              onChange={(evento) => cambiar('acteco', Number(evento.target.value))}
              placeholder="477300"
            />
          </div>
          <div>
            <label className="etiqueta" htmlFor="tri-sucursal">
              Código de sucursal
            </label>
            <input
              id="tri-sucursal"
              type="number"
              className="campo"
              min={1}
              value={formulario.codigoSucursal || 1}
              onChange={(evento) => cambiar('codigoSucursal', Number(evento.target.value))}
            />
          </div>
          <div>
            <label className="etiqueta" htmlFor="tri-direccion">
              Dirección
            </label>
            <input
              id="tri-direccion"
              className="campo"
              maxLength={250}
              value={formulario.direccion}
              onChange={(evento) => cambiar('direccion', evento.target.value)}
              placeholder="Av. Providencia 1234"
            />
          </div>
          <div>
            <label className="etiqueta" htmlFor="tri-comuna">
              Comuna
            </label>
            <input
              id="tri-comuna"
              className="campo"
              maxLength={100}
              value={formulario.comuna}
              onChange={(evento) => cambiar('comuna', evento.target.value)}
              placeholder="Providencia"
            />
          </div>
        </div>

        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            className="mt-0.5 rounded border-slate-300"
            checked={formulario.boletasCertificadas}
            onChange={(evento) => cambiar('boletasCertificadas', evento.target.checked)}
          />
          <span>
            El SII ya certificó el set de boletas de esta óptica
            <span className="block text-xs text-slate-500">
              Sin esta certificación el SII rechaza los documentos en producción.
            </span>
          </span>
        </label>

        {errorFormulario && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {errorFormulario}
          </p>
        )}

        <div className="flex justify-end">
          <BotonCargando
            type="submit"
            cargando={guardando}
            texto="Guardar datos tributarios"
            textoCargando="Guardando…"
          />
        </div>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Certificado digital</h3>
        {certificado?.cargado ? (
          <div className="grid gap-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
              <p className="font-semibold">{certificado.nombreArchivo}</p>
              <p className="text-xs">
                {certificado.venceEn
                  ? `Vence el ${formatoFecha(certificado.venceEn)}`
                  : 'Sin fecha de vencimiento informada'}
              </p>
            </div>
            <div className="flex justify-end">
              <button type="button" className="boton-secundario" onClick={quitar}>
                Quitar certificado
              </button>
            </div>
          </div>
        ) : (
          <form className="grid gap-3" onSubmit={subir}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="etiqueta" htmlFor="tri-archivo">
                  Archivo .pfx
                </label>
                <input
                  id="tri-archivo"
                  type="file"
                  accept=".pfx,.p12"
                  className="campo"
                  onChange={(evento) => setArchivo(evento.target.files?.[0] ?? null)}
                />
              </div>
              <div>
                <label className="etiqueta" htmlFor="tri-clave">
                  Contraseña del certificado
                </label>
                <input
                  id="tri-clave"
                  type="password"
                  className="campo"
                  autoComplete="new-password"
                  value={clave}
                  onChange={(evento) => setClave(evento.target.value)}
                />
              </div>
            </div>
            <p className="text-xs text-slate-500">
              El certificado y su contraseña se guardan cifrados y nunca se muestran de vuelta.
            </p>
            {errorCertificado && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {errorCertificado}
              </p>
            )}
            <div className="flex justify-end">
              <BotonCargando
                type="submit"
                cargando={subiendo}
                texto="Cargar certificado"
                textoCargando="Cargando…"
              />
            </div>
          </form>
        )}
      </div>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Folios autorizados</h3>
        <p className="mb-3 text-sm text-slate-600">
          Cada tipo de documento consume su propio rango de folios. Las boletas necesitan
          folios tipo 39; para anular una boleta hace falta un folio de nota de crédito
          tipo 61.
        </p>

        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Boletas (39)
            </p>
            {folios && folios.disponibles > 0 ? (
              <p className="mt-1 text-sm text-slate-700">
                Rango {folios.folioDesde}–{folios.folioHasta} · quedan{' '}
                <strong>{folios.disponibles}</strong>
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-500">Sin folios</p>
            )}
          </div>
          <div className="rounded-lg border border-slate-200 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Notas de crédito (61)
            </p>
            {foliosNotaCredito && foliosNotaCredito.disponibles > 0 ? (
              <p className="mt-1 text-sm text-slate-700">
                Rango {foliosNotaCredito.folioDesde}–{foliosNotaCredito.folioHasta} · quedan{' '}
                <strong>{foliosNotaCredito.disponibles}</strong>
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-500">
                Sin folios · no se puede anular
              </p>
            )}
          </div>
        </div>

        {folios && folios.disponibles > 0 && folios.disponibles <= folios.umbralAviso && (
          <Aviso tipo="alerta">
            Quedan pocos folios de boleta. Descargue un CAF nuevo antes de que se agoten.
          </Aviso>
        )}

        {errorFolios && (
          <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {errorFolios}
          </p>
        )}

        <div className="flex flex-wrap items-end justify-end gap-3">
          <label className="grid gap-1 text-xs font-medium text-slate-600">
            Tipo de documento
            <select
              value={tipoCaf}
              onChange={(e) => setTipoCaf(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            >
              <option value={39}>Boleta electrónica (39)</option>
              <option value={61}>Nota de crédito (61)</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-slate-600">
            Cantidad de folios
            <input
              type="number"
              min={1}
              max={1000}
              value={cantidadFolios}
              onChange={(e) => setCantidadFolios(Number(e.target.value))}
              className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </label>
          <BotonCargando
            type="button"
            cargando={descargandoFolios}
            texto="Descargar CAF del SII"
            textoCargando="Descargando…"
            onClick={descargarCaf}
            disabled={!certificado?.cargado || cantidadFolios < 1}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          El SII demora entre 40 y 80 segundos en entregar el CAF. No cierre esta
          pantalla mientras se descarga.
        </p>
        {!certificado?.cargado && (
          <p className="mt-1 text-xs text-slate-500">
            Cargue primero el certificado digital: el SII lo exige para entregar folios.
          </p>
        )}
      </div>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Prueba de emisión</h3>
        <p className="mb-3 text-sm text-slate-600">
          Emite una boleta de prueba al SII. Si la acepta, las boletas quedan habilitadas
          para tu óptica. Consume un folio real del CAF cargado.
        </p>
        {errorPrueba && (
          <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {errorPrueba}
          </p>
        )}
        {datos?.pruebaEstado === 'RECHAZADO' && datos.pruebaMensaje && (
          <Aviso tipo="alerta">
            <strong>La prueba falló:</strong> {datos.pruebaMensaje}
          </Aviso>
        )}
        <div className="flex justify-end">
          <BotonCargando
            type="button"
            cargando={probando}
            texto="Generar boleta de prueba"
            textoCargando="Enviando al SII…"
            onClick={ejecutarPrueba}
            disabled={!certificado?.cargado || (folios?.disponibles ?? 0) <= 0}
          />
        </div>
        {(!certificado?.cargado || (folios?.disponibles ?? 0) <= 0) && (
          <p className="mt-2 text-xs text-slate-500">
            Cargue el certificado y descargue folios antes de probar la emisión.
          </p>
        )}
      </div>
      </fieldset>
      </div>
    </section>
  )
}

export default ConfiguracionTributaria
