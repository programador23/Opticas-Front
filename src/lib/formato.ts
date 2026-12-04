export const formatoClp = (valor: number | null | undefined): string =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(valor ?? 0)

export const formatoFecha = (valor: string | null | undefined): string => {
  if (!valor) return '—'
  const [anio, mes, dia] = valor.slice(0, 10).split('-')
  return `${dia}-${mes}-${anio}`
}

export const formatoFechaHora = (valor: string | null | undefined): string => {
  if (!valor) return '—'
  return new Date(valor).toLocaleString('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Fecha de hoy en horario local (no UTC) en formato YYYY-MM-DD. */
export const hoyIso = (): string => {
  const ahora = new Date()
  const anio = ahora.getFullYear()
  const mes = String(ahora.getMonth() + 1).padStart(2, '0')
  const dia = String(ahora.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

/** Valida el RUT chileno con modulo 11 (misma regla que el backend). */
/**
 * Formatea un RUT chileno mientras se escribe: solo admite digitos y K, y
 * agrega los puntos de miles y el guion antes del digito verificador.
 * Ej: "123456785" -> "12.345.678-5"
 */
export const formatearRut = (valor: string): string => {
  const limpio = valor.replace(/[^0-9kK]/g, '').toUpperCase().slice(0, 9)
  if (limpio.length === 0) return ''
  if (limpio.length === 1) return limpio
  const cuerpo = limpio.slice(0, -1)
  const dv = limpio.slice(-1)
  const conPuntos = cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${conPuntos}-${dv}`
}

export const validarRut = (rut: string): boolean => {
  const limpio = rut.replace(/[.\s]/g, '').toUpperCase()
  if (!/^\d{1,8}-?[\dK]$/.test(limpio)) return false
  const normalizado = limpio.includes('-')
    ? limpio
    : `${limpio.slice(0, -1)}-${limpio.slice(-1)}`
  const [cuerpo, dv] = normalizado.split('-')
  let suma = 0
  let multiplicador = 2
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * multiplicador
    multiplicador = multiplicador === 7 ? 2 : multiplicador + 1
  }
  const resto = 11 - (suma % 11)
  const esperado = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto)
  return esperado === dv
}

export const numeroNacionalChile = (telefono: string): string => {
  const digitos = telefono.replace(/\D/g, '')
  return digitos.startsWith('56') ? digitos.slice(2) : digitos
}

export const normalizarTelefonoChile = (telefono: string): string => {
  const numeroNacional = numeroNacionalChile(telefono)
  if (!numeroNacional) return ''
  const grupos = [
    numeroNacional.slice(0, 1),
    numeroNacional.slice(1, 5),
    numeroNacional.slice(5),
  ].filter(Boolean)
  return `+56 ${grupos.join(' ')}`
}

/** Genera el enlace wa.me con mensaje prellenado. */
export const enlaceWhatsapp = (telefono: string | null | undefined, mensaje: string): string | null => {
  if (!telefono) return null
  const numero = numeroNacionalChile(telefono)
  if (numero.length < 8) return null
  return `https://wa.me/56${numero}?text=${encodeURIComponent(mensaje)}`
}

export const ETIQUETAS_ESTADO: Record<string, string> = {
  COTIZACION: 'Cotización',
  EN_LABORATORIO: 'En laboratorio',
  EN_BISELADO: 'En biselado',
  LISTO_PARA_ENTREGA: 'Listo para entrega',
  ENTREGADO: 'Entregado',
  ANULADA: 'Anulada',
}

export const COLORES_ESTADO: Record<string, string> = {
  COTIZACION: 'bg-slate-100 text-slate-700 ring-slate-200',
  EN_LABORATORIO: 'bg-amber-100 text-amber-800 ring-amber-200',
  EN_BISELADO: 'bg-sky-100 text-sky-800 ring-sky-200',
  LISTO_PARA_ENTREGA: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  ENTREGADO: 'bg-slate-200 text-slate-600 ring-slate-300',
  ANULADA: 'bg-rose-100 text-rose-700 ring-rose-200',
  // Cotizacion con mas de 7 dias sin confirmar
  VENCIDA: 'bg-orange-100 text-orange-800 ring-orange-200',
}

export const ETIQUETAS_MEDIO_PAGO: Record<string, string> = {
  EFECTIVO: 'Efectivo',
  TARJETA: 'Tarjeta',
  TRANSFERENCIA: 'Transferencia',
}
