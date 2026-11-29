import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useSesion } from '../lib/SesionContexto'
import SelectorOptica from './SelectorOptica'
import { Isotipo } from './Marca'

const enlaces = [
  { ruta: '/meson', etiqueta: 'Mesón', icono: '🧾' },
  { ruta: '/taller', etiqueta: 'Taller', icono: '🛠️' },
  { ruta: '/libro-recetas', etiqueta: 'Libro de Recetas', icono: '📖' },
  { ruta: '/inventario-caja', etiqueta: 'Inventario y Caja', icono: '📦' },
  { ruta: '/agenda', etiqueta: 'Agenda', icono: '📅' },
  { ruta: '/reportes', etiqueta: 'Reportes', icono: '📈', soloAdmin: true },
  { ruta: '/opticas', etiqueta: 'Ópticas', icono: '🏢', soloMaster: true },
]

const Layout = () => {
  const { sesion, esMaster, cerrar } = useSesion()
  const navegar = useNavigate()
  const [menuAbierto, setMenuAbierto] = useState(false)

  const salir = () => {
    cerrar()
    navegar('/login', { replace: true })
  }

  const esAdmin = sesion?.rol === 'ADMIN_OPTICA' || esMaster
  const visibles = enlaces.filter((enlace) => {
    if (enlace.soloMaster) return esMaster
    if (enlace.soloAdmin) return esAdmin
    return true
  })

  const etiquetaRol =
    sesion?.rol === 'MASTER'
      ? 'Administrador master'
      : sesion?.rol === 'ADMIN_OPTICA'
        ? 'Administrador'
        : 'Vendedor'

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="no-imprimir sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Isotipo tamano={40} className="shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-slate-900">
                {sesion?.opticaNombre ?? (esMaster ? 'Administración master' : 'Enfoca')}
              </p>
              <p className="truncate text-xs text-slate-500">
                {sesion?.nombre} · {etiquetaRol}
              </p>
            </div>
          </div>

          <div className="ml-auto hidden lg:block">
            <SelectorOptica />
          </div>

          <nav className="ml-auto hidden items-center gap-1 lg:flex">
            {visibles.map((enlace) => (
              <NavLink
                key={enlace.ruta}
                to={enlace.ruta}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-marca-50 text-marca-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <span aria-hidden className="mr-1.5">
                  {enlace.icono}
                </span>
                {enlace.etiqueta}
              </NavLink>
            ))}
          </nav>

          <button type="button" className="boton-secundario ml-auto lg:ml-0" onClick={salir}>
            Salir
          </button>

          <button
            type="button"
            className="boton-secundario lg:hidden"
            aria-label="Abrir menú"
            onClick={() => setMenuAbierto((abierto) => !abierto)}
          >
            ☰
          </button>
        </div>

        {menuAbierto && (
          <nav className="grid gap-1 border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <div className="pb-2">
              <SelectorOptica />
            </div>
            {visibles.map((enlace) => (
              <NavLink
                key={enlace.ruta}
                to={enlace.ruta}
                onClick={() => setMenuAbierto(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold ${
                    isActive ? 'bg-marca-50 text-marca-700' : 'text-slate-600'
                  }`
                }
              >
                <span aria-hidden className="mr-2">
                  {enlace.icono}
                </span>
                {enlace.etiqueta}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}

export default Layout
