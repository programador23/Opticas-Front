/** Color de marca por defecto: el azul de Enfoca. */
export const COLOR_MARCA_POR_DEFECTO = '#254EEB'

/**
 * Pasos de la escala `brand`. El peso positivo mezcla con blanco y el
 * negativo con negro, de modo que cualquier color base produzca una escala
 * valida sin importar su luminosidad.
 */
const ESCALA: ReadonlyArray<readonly [number, number]> = [
  [50, 0.95],
  [100, 0.9],
  [200, 0.78],
  [300, 0.62],
  [400, 0.4],
  [500, 0.2],
  [600, 0],
  [700, -0.18],
  [800, -0.32],
  [900, -0.45],
  [950, -0.62],
]

/** Colores sugeridos en el formulario de opticas. */
export const COLORES_SUGERIDOS = [
  { nombre: 'Azul Enfoca', valor: '#254EEB' },
  { nombre: 'Índigo', valor: '#4F46E5' },
  { nombre: 'Violeta', valor: '#7C3AED' },
  { nombre: 'Fucsia', valor: '#C026D3' },
  { nombre: 'Rosa', valor: '#E11D48' },
  { nombre: 'Rojo', valor: '#DC2626' },
  { nombre: 'Naranja', valor: '#EA580C' },
  { nombre: 'Ámbar', valor: '#D97706' },
  { nombre: 'Verde', valor: '#16A34A' },
  { nombre: 'Esmeralda', valor: '#059669' },
  { nombre: 'Teal', valor: '#0D9488' },
  { nombre: 'Cian', valor: '#0891B2' },
  { nombre: 'Celeste', valor: '#0284C7' },
  { nombre: 'Grafito', valor: '#475569' },
] as const

export const colorValido = (color: string | null | undefined): color is string =>
  typeof color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(color)

const aRgb = (hex: string): [number, number, number] => {
  const limpio = hex.replace('#', '')
  return [
    parseInt(limpio.slice(0, 2), 16),
    parseInt(limpio.slice(2, 4), 16),
    parseInt(limpio.slice(4, 6), 16),
  ]
}

const mezclar = (canal: number, objetivo: number, peso: number) =>
  Math.round(canal + (objetivo - canal) * peso)

/** Devuelve la escala completa como triplas RGB ("238 244 255"). */
export const escalaMarca = (color: string): Record<number, string> => {
  const [r, g, b] = aRgb(colorValido(color) ? color : COLOR_MARCA_POR_DEFECTO)
  const salida: Record<number, string> = {}
  for (const [paso, peso] of ESCALA) {
    const objetivo = peso >= 0 ? 255 : 0
    const intensidad = Math.abs(peso)
    salida[paso] = `${mezclar(r, objetivo, intensidad)} ${mezclar(g, objetivo, intensidad)} ${mezclar(b, objetivo, intensidad)}`
  }
  return salida
}

/**
 * Escribe la escala en variables CSS sobre <html>. Tailwind lee esas
 * variables, asi que toda la interfaz cambia de color sin recompilar.
 */
export const aplicarColorMarca = (color?: string | null) => {
  const escala = escalaMarca(colorValido(color) ? color : COLOR_MARCA_POR_DEFECTO)
  const raiz = document.documentElement
  for (const [paso, valor] of Object.entries(escala)) {
    raiz.style.setProperty(`--brand-${paso}`, valor)
  }
}
