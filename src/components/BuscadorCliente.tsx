import { useEffect, useMemo, useState } from 'react'
import { crearCliente, clientePorRut } from '../services/apiClientes'
import { formatearRut, normalizarTelefonoChile, validarRut } from '../lib/formato'
import { ErrorApi } from '../services/clienteHttp'
import TelefonoChileInput from './TelefonoChileInput'
import { IconoIntercambiar } from './Iconos'

export interface ClienteSeleccionado {
  id: number
  rut: string
  rutFormateado: string
  nombreCompleto: string
  telefonoWhatsapp: string | null
}

interface Props {
  cliente: ClienteSeleccionado | null
  onSeleccionar: (cliente: ClienteSeleccionado | null) => void
}

const BuscadorCliente = ({ cliente, onSeleccionar }: Props) => {
  const [rut, setRut] = useState('')
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [modoAlta, setModoAlta] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errorLongitudRut, setErrorLongitudRut] = useState(false)
  const [buscando, setBuscando] = useState(false)

  useEffect(() => {
    if (!cliente) {
      setRut('')
      setNombre('')
      setTelefono('')
      setModoAlta(false)
      setErrorLongitudRut(false)
    }
  }, [cliente])

  const rutValido = useMemo(() => (rut.length > 0 ? validarRut(rut) : null), [rut])

  const buscar = async () => {
    setError(null)
    if (!validarRut(rut)) {
      setError('El RUT no es válido (revise el dígito verificador)')
      return
    }
    setBuscando(true)
    try {
      const encontrado = await clientePorRut(rut)
      onSeleccionar(encontrado)
      setModoAlta(false)
    } catch (ex) {
      if (ex instanceof ErrorApi && ex.estado === 404) {
        setModoAlta(true)
      } else {
        setError(ex instanceof ErrorApi ? ex.mensaje : 'Error al buscar el cliente')
      }
    } finally {
      setBuscando(false)
    }
  }

  const crear = async () => {
    setError(null)
    if (!nombre.trim()) {
      setError('Ingrese el nombre del cliente')
      return
    }
    if (!validarRut(rut)) {
      setError('El RUT no es válido')
      return
    }
    setBuscando(true)
    try {
      const nuevo = await crearCliente({
        rut,
        nombreCompleto: nombre.trim(),
        telefonoWhatsapp: normalizarTelefonoChile(telefono) || undefined,
      })
      onSeleccionar(nuevo)
      setModoAlta(false)
    } catch (ex) {
      setError(ex instanceof ErrorApi ? ex.mensaje : 'Error al crear el cliente')
    } finally {
      setBuscando(false)
    }
  }

  if (cliente) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-emerald-900">{cliente.nombreCompleto}</p>
          <p className="text-xs text-emerald-700">
            {cliente.rutFormateado}
            {cliente.telefonoWhatsapp ? ` · ${cliente.telefonoWhatsapp}` : ''}
          </p>
        </div>
        <button
          type="button"
          className="boton-secundario inline-flex items-center gap-1.5"
          onClick={() => onSeleccionar(null)}
        >
          <IconoIntercambiar className="h-4 w-4" />
          Cambiar
        </button>
      </div>
    )
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[180px] flex-1">
          <label className="etiqueta" htmlFor="rut-cliente">
            RUT del cliente
          </label>
          <input
            id="rut-cliente"
            className={`campo ${rutValido === false ? 'border-rose-400' : ''}`}
            placeholder="12345678-5"
            maxLength={12}
            aria-describedby={errorLongitudRut ? 'error-longitud-rut' : undefined}
            value={rut}
            onChange={(evento) => {
              const valor = evento.target.value
              if (valor.replace(/[^0-9kK]/g, '').length > 9) {
                setErrorLongitudRut(true)
                return
              }
              setErrorLongitudRut(false)
              setRut(formatearRut(valor))
            }}
            onKeyDown={(evento) => evento.key === 'Enter' && void buscar()}
          />
          {errorLongitudRut && (
            <p id="error-longitud-rut" role="alert" className="mt-1 text-sm font-medium text-rose-700">
              El RUT admite máximo 8 dígitos más el dígito verificador.
            </p>
          )}
        </div>
        <button type="button" className="boton-primario" onClick={buscar} disabled={buscando || !rut}>
          {buscando ? 'Buscando…' : 'Buscar'}
        </button>
      </div>

      {modoAlta && (
        <div className="grid gap-3 rounded-lg border border-sky-200 bg-sky-50 p-3 sm:grid-cols-2">
          <p className="sm:col-span-2 text-sm text-sky-900">
            No existe un cliente con ese RUT. Complete los datos para crearlo.
          </p>
          <div>
            <label className="etiqueta" htmlFor="nombre-cliente">
              Nombre completo
            </label>
            <input
              id="nombre-cliente"
              className="campo"
              value={nombre}
              onChange={(evento) => setNombre(evento.target.value)}
            />
          </div>
          <div>
            <label className="etiqueta" htmlFor="telefono-cliente">
              WhatsApp
            </label>
            <TelefonoChileInput
              id="telefono-cliente"
              value={telefono}
              onChange={setTelefono}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="boton-secundario" onClick={() => setModoAlta(false)}>
              Cancelar
            </button>
            <button type="button" className="boton-primario" onClick={crear} disabled={buscando}>
              Crear cliente
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-sm font-medium text-rose-700">{error}</p>}
    </div>
  )
}

export default BuscadorCliente
