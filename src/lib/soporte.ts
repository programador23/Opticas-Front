/**
 * Canal de soporte de Enfoca. El numero se configura con
 * VITE_SOPORTE_WHATSAPP en formato internacional sin signos (por ejemplo
 * 56912345678). Sin la variable no se ofrece el canal: es preferible no
 * mostrar un enlace que no responde.
 */
export const NUMERO_SOPORTE = (import.meta.env.VITE_SOPORTE_WHATSAPP ?? '').replace(/\D/g, '')

export const soporteConfigurado = NUMERO_SOPORTE.length >= 8

/** Enlace wa.me con mensaje prellenado, o null si no hay numero configurado. */
export const enlaceSoporte = (mensaje: string): string | null =>
  soporteConfigurado
    ? `https://wa.me/${NUMERO_SOPORTE}?text=${encodeURIComponent(mensaje)}`
    : null
