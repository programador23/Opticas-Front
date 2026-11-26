/**
 * Reglas de validacion de una prescripcion optica (practica chilena).
 *
 * - Esfera y cilindro: con signo (+/-) y multiplos exactos de 0.25 D.
 * - Eje: entero 0..180, obligatorio solo si el cilindro tiene valor.
 * - Adicion: nunca negativa y multiplo de 0.25 D.
 * - DP y altura: milimetros positivos en pasos de 0.5 mm.
 */

export const PASO_DIOPTRIA = 0.25
export const PASO_MILIMETRO = 0.5
export const EJE_MAXIMO = 180
export const ESFERA_MAXIMA = 25
export const CILINDRO_MAXIMO = 15
export const ADICION_MAXIMA = 6
export const MEDIDA_MAXIMA = 99.5

export type Ojo = 'OD' | 'OI'

export interface ValoresOjo {
  esfera: number | null
  cilindro: number | null
  eje: number | null
  adicion: number | null
  dp: number | null
  altura: number | null
}

/** Trabaja en centesimas para evitar errores de punto flotante. */
const centesimas = (valor: number): number => Math.round(valor * 100)

export const esMultiploDioptria = (valor: number): boolean => centesimas(valor) % 25 === 0

export const esMultiploMilimetro = (valor: number): boolean => Math.round(valor * 10) % 5 === 0

export const esEntero = (valor: number): boolean => Number.isInteger(valor)

/** Muestra siempre el signo en dioptrias para evitar confusiones en el taller. */
export const formatearDioptria = (valor: number | null | undefined): string => {
  if (valor === null || valor === undefined) return ''
  const signo = valor > 0 ? '+' : valor < 0 ? '-' : ''
  return `${signo}${Math.abs(valor).toFixed(2)}`
}

export const formatearMedida = (valor: number | null | undefined): string => {
  if (valor === null || valor === undefined) return ''
  return Number.isInteger(valor) ? String(valor) : valor.toFixed(1)
}

/** Convierte el texto del input a numero aceptando coma decimal. */
export const aNumero = (texto: string): number | null => {
  const limpio = texto.trim().replace(',', '.')
  if (limpio === '' || limpio === '-' || limpio === '+' || limpio === '.' || limpio === '-.') return null
  const numero = Number(limpio)
  return Number.isFinite(numero) ? numero : null
}

export const cilindroTieneValor = (cilindro: number | null): boolean =>
  cilindro !== null && cilindro !== 0

/** Devuelve los errores del ojo indicado (lista vacia si todo esta correcto). */
export const validarOjo = (ojo: Ojo, valores: ValoresOjo): string[] => {
  const errores: string[] = []

  if (valores.esfera !== null) {
    if (!esMultiploDioptria(valores.esfera)) {
      errores.push(`${ojo}: la esfera debe ser múltiplo de 0.25`)
    } else if (Math.abs(valores.esfera) > ESFERA_MAXIMA) {
      errores.push(`${ojo}: la esfera está fuera de rango (±${ESFERA_MAXIMA})`)
    }
  }

  if (valores.cilindro !== null) {
    if (!esMultiploDioptria(valores.cilindro)) {
      errores.push(`${ojo}: el cilindro debe ser múltiplo de 0.25`)
    } else if (Math.abs(valores.cilindro) > CILINDRO_MAXIMO) {
      errores.push(`${ojo}: el cilindro está fuera de rango (±${CILINDRO_MAXIMO})`)
    }
  }

  const tieneCilindro = cilindroTieneValor(valores.cilindro)
  if (!tieneCilindro) {
    if (valores.eje !== null) {
      errores.push(`${ojo}: el eje debe quedar vacío cuando el cilindro es 0`)
    }
  } else if (valores.eje === null) {
    errores.push(`${ojo}: el eje es obligatorio cuando el cilindro tiene valor`)
  } else if (!esEntero(valores.eje) || valores.eje < 0 || valores.eje > EJE_MAXIMO) {
    errores.push(`${ojo}: el eje debe ser un entero entre 0 y 180`)
  }

  if (valores.adicion !== null) {
    if (valores.adicion < 0) {
      errores.push(`${ojo}: la adición no puede ser negativa`)
    } else if (!esMultiploDioptria(valores.adicion)) {
      errores.push(`${ojo}: la adición debe ser múltiplo de 0.25`)
    } else if (valores.adicion > ADICION_MAXIMA) {
      errores.push(`${ojo}: la adición está fuera de rango (máximo ${ADICION_MAXIMA})`)
    }
  }

  const medidas: [string, number | null][] = [
    ['la DP', valores.dp],
    ['la altura', valores.altura],
  ]
  for (const [nombre, valor] of medidas) {
    if (valor === null) continue
    if (valor <= 0) {
      errores.push(`${ojo}: ${nombre} debe ser mayor a 0`)
    } else if (!esMultiploMilimetro(valor)) {
      errores.push(`${ojo}: ${nombre} debe ser múltiplo de 0.5 mm`)
    } else if (valor > MEDIDA_MAXIMA) {
      errores.push(`${ojo}: ${nombre} está fuera de rango (máximo ${MEDIDA_MAXIMA} mm)`)
    }
  }

  return errores
}

export interface ValoresReceta {
  od: ValoresOjo
  oi: ValoresOjo
}

export const validarReceta = (valores: ValoresReceta): string[] => [
  ...validarOjo('OD', valores.od),
  ...validarOjo('OI', valores.oi),
]

/** Aviso util: si la DP parece la distancia total en vez de la nasopupilar. */
export const avisoDpTotal = (valores: ValoresReceta): string | null => {
  const { od, oi } = valores
  if (od.dp !== null && oi.dp !== null && od.dp > 45 && oi.dp > 45) {
    return 'La DP parece la distancia total. Registre la DP nasopupilar (la mitad) en cada ojo.'
  }
  return null
}
