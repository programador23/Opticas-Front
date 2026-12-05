import { useNavigate } from 'react-router-dom'
import { useSesion } from '../lib/SesionContexto'
import GestionUsuarios from '../components/GestionUsuarios'
import type { Optica } from '../lib/tipos'

/**
 * Gestion de usuarios de la propia optica. El administrador crea y edita a su
 * equipo sin depender del master. El tope lo fija el plan contratado.
 */
const UsuariosPage = () => {
  const { sesion } = useSesion()
  const navegar = useNavigate()

  // GestionUsuarios solo necesita id y nombre para operar.
  const optica = sesion?.opticaId == null
    ? null
    : ({ id: sesion.opticaId, nombre: sesion.opticaNombre ?? 'Mi óptica' } as Optica)

  return (
    <div className="grid gap-4">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Administración
        </p>
        <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">Usuarios</h1>
        <p className="mt-1 text-sm text-slate-500">
          Cree y administre las cuentas que pueden ingresar a {sesion?.opticaNombre ?? 'la óptica'}.
        </p>
      </header>

      <GestionUsuarios abierto optica={optica} onCerrar={() => navegar('/meson')} />
    </div>
  )
}

export default UsuariosPage
