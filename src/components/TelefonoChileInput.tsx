import { numeroNacionalChile } from '../lib/formato'

interface Props {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

const TelefonoChileInput = ({ id, value, onChange, placeholder = '9 1234 5678' }: Props) => {
  return (
    <div className="flex">
      <span
        id={`${id}-codigo-pais`}
        className="inline-flex shrink-0 items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-600"
      >
        +56
      </span>
      <input
        id={id}
        className="campo min-w-0 rounded-l-none border-l-0"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        aria-describedby={`${id}-codigo-pais`}
        placeholder={placeholder}
        value={numeroNacionalChile(value)}
        onChange={(evento) => onChange(numeroNacionalChile(evento.target.value).slice(0, 9))}
      />
    </div>
  )
}

export default TelefonoChileInput
