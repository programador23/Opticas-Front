import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useSesion } from '../lib/SesionContexto'

const enlaces = [
  { ruta: '/meson', etiqueta: 'Mesón', icono: '🧾' },
  { ruta: '/taller', etiqueta: 'Taller', icono: '🛠️' },
  { ruta: '/libro-recetas', etiqueta: 'Libro de Recetas', icono: '📖' },
  { ruta: '/inventario-caja', etiqueta: 'Inventario y Caja', icono: '📦' },
  { ruta: '/agenda', etiqueta: 'Agenda', icono: '📅' },
  { ruta: '/reportes', etiqueta: 'Reportes', icono: '📈', soloAdmin: true },
]

const Layout = () => {
  const { sesion, cerrar } = useSesion()
  const navegar = useNavigate()
  const [menuAbierto, setMenuAbierto] = useState(false)

  const salir = () => {
    cerrar()
    navegar('/login', { replace: true })
  }

  const visibles = enlaces.filter((enlace) => !enlace.soloAdmin || sesion?.rol === 'ADMIN_OPTICA')

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="no-imprimir sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-marca-600 text-lg font-bold text-white">
              Ó
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-slate-900">
                {sesion?.opticaNombre ?? 'Óptica'}
              </p>
              <p className="truncate text-xs text-slate-500">
                {sesion?.nombre} · {sesion?.rol === 'ADMIN_OPTICA' ? 'Administrador' : 'Vendedor'}
              </p>
            </div>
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
