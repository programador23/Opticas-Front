interface Props {
  /** Tamaño del isotipo en píxeles. */
  tamano?: number
  /** Muestra el nombre junto al isotipo. */
  conNombre?: boolean
  /** Variante para fondos oscuros. */
  claro?: boolean
  className?: string
}

interface PropsIsotipo {
  tamano?: number
  className?: string
  /** URL del logo de la óptica. Si falta, se dibuja el isotipo de Enfoca. */
  logoUrl?: string | null
  /** Color de marca de la óptica, usado por el isotipo de respaldo. */
  color?: string | null
}

/**
 * Isotipo de Enfoca: un ojo formado por el diafragma de una lente, con la
 * estrella de la bandera chilena como pupila. Si la óptica cargó su propio
 * logo, se muestra esa imagen en su lugar.
 */
export const Isotipo = ({ tamano = 40, className = '', logoUrl, color }: PropsIsotipo) => {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt=""
        width={tamano}
        height={tamano}
        className={`shrink-0 rounded-lg object-contain ${className}`}
      />
    )
  }
  return (
    <svg
      viewBox="0 0 128 128"
      width={tamano}
      height={tamano}
      className={className}
      role="img"
      aria-label="Enfoca"
    >
      <rect width="128" height="128" rx="28" fill={color ?? '#254EEB'} />
      <path
        d="M14 64C30 40 46 30 64 30s34 10 50 34c-16 24-32 34-50 34S30 88 14 64Z"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <circle cx="64" cy="64" r="19" fill="#FFFFFF" />
      <polygon
        fill="#D52B1E"
        points="64,50 67.53,60.15 78.27,60.37 69.71,66.85 72.82,77.14 64,71 55.18,77.14 58.29,66.85 49.73,60.37 60.47,60.15"
      />
    </svg>
  )
}

const Marca = ({ tamano = 40, conNombre = true, claro = false, className = '' }: Props) => (
  <span className={`inline-flex items-center gap-2.5 ${className}`}>
    <Isotipo tamano={tamano} />
    {conNombre && (
      <span className="min-w-0 leading-tight">
        <span
          className={`block text-base font-extrabold tracking-tight ${
            claro ? 'text-white' : 'text-slate-900'
          }`}
        >
          Enfoca
        </span>
        <span
          className={`block text-[10px] font-semibold uppercase tracking-[0.14em] ${
            claro ? 'text-white/70' : 'text-slate-500'
          }`}
        >
          Ópticas · Chile
        </span>
      </span>
    )}
  </span>
)

export default Marca
