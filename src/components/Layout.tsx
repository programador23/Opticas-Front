import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useSesion } from '../lib/SesionContexto'
import { useLogoOptica } from '../lib/useLogoOptica'
import SelectorOptica from './SelectorOptica'
import SelectorSucursal from './SelectorSucursal'
import ResumenSuscripcion from './ResumenSuscripcion'
import ModalCambiarPassword from './ModalCambiarPassword'
import BuscadorGlobal from './BuscadorGlobal'
import BotonSoporte from './BotonSoporte'
import { Isotipo } from './Marca'
import { Modal } from './Comunes'
import { obtenerEstadoTributario } from '../services/apiDte'
import {
  IconoAgenda,
  IconoAjustes,
  IconoAuditoria,
  IconoBuscar,
  IconoCandado,
  IconoInicio,
  IconoCerrar,
  IconoInventario,
  IconoBoletas,
  IconoMenu,
  IconoMeson,
  IconoOpticas,
  IconoPlan,
  IconoRecetas,
  IconoReportes,
  IconoSalir,
  IconoTaller,
  IconoUsuarios,
} from './Iconos'

/**
 * Menu de operacion.
 *
 * REGLA: todo lo ligado a boletas electronicas (menu, rutas, botones, modales)
 * solo existe si la optica activo el interruptor en Ajustes. El flag viaja en
 * `datos.boletasHabilitadas` del estado tributario. Si agregas una pantalla o
 * accion nueva de boletas, condicionala igual: `soloConBoletas` en el menu y
 * `RutaConBoletas` en la ruta.
 */
const operacion = [
  { ruta: '/inicio-general', etiqueta: 'Inicio', Icono: IconoInicio, soloMostrador: true },
  { ruta: '/meson', etiqueta: 'Mesón', Icono: IconoMeson, soloMostrador: true },
  { ruta: '/taller', etiqueta: 'Taller', Icono: IconoTaller, soloMostrador: true },
  { ruta: '/libro-recetas', etiqueta: 'Libro de Recetas', Icono: IconoRecetas, soloMostrador: true },
  { ruta: '/inicio', etiqueta: 'Inicio', Icono: IconoInicio, soloTecnologo: true },
  { ruta: '/mis-recetas', etiqueta: 'Mis Recetas', Icono: IconoRecetas, soloTecnologo: true },
  { ruta: '/mis-fichas', etiqueta: 'Mis Fichas Clínicas', Icono: IconoRecetas, soloTecnologo: true },
  { ruta: '/inventario-caja', etiqueta: 'Inventario y Caja', Icono: IconoInventario, soloMostrador: true },
  { ruta: '/boletas', etiqueta: 'Boletas', Icono: IconoBoletas, soloMostrador: true, soloConBoletas: true },
  { ruta: '/agenda', etiqueta: 'Agenda', Icono: IconoAgenda },
]

const administracion = [
  { ruta: '/reportes', etiqueta: 'Reportes', Icono: IconoReportes, soloAdmin: true },
  { ruta: '/usuarios', etiqueta: 'Usuarios', Icono: IconoUsuarios, soloAdmin: true },
  { ruta: '/opticas', etiqueta: 'Ópticas', Icono: IconoOpticas, soloMaster: true },
  { ruta: '/planes', etiqueta: 'Planes', Icono: IconoPlan, soloMaster: true },
  { ruta: '/auditoria', etiqueta: 'Auditoria', Icono: IconoAuditoria, soloMaster: true, conCandado: true },
  // Los ajustes van al final: es donde se buscan y no compiten con la
  // operacion diaria.
  { ruta: '/mi-optica', etiqueta: 'Ajustes', Icono: IconoAjustes, soloAdmin: true },
]

/** Boton del header que abre la busqueda global. */
const BotonBuscador = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-400 transition hover:border-slate-300 hover:text-slate-600"
    aria-label="Buscar en el sistema"
  >
    <IconoBuscar className="h-4 w-4" />
    <span className="hidden sm:inline">Buscar?</span>
    <kbd className="ml-2 hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 sm:inline">
      Ctrl K
    </kbd>
  </button>
)

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() ?? '')
    .join('')

const Layout = () => {
  const { sesion, esMaster, cerrar } = useSesion()
  const logoUrl = useLogoOptica()
  const navegar = useNavigate()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [confirmarAuditoria, setConfirmarAuditoria] = useState(false)
  const [cambiarPassword, setCambiarPassword] = useState(false)
  const [buscadorAbierto, setBuscadorAbierto] = useState(false)
  const [boletasActivas, setBoletasActivas] = useState(false)

  // El modulo de boletas solo existe si la optica lo activo en Ajustes.
  useEffect(() => {
    if (!sesion?.opticaId) {
      setBoletasActivas(false)
      return
    }
    obtenerEstadoTributario()
      .then((estado) => setBoletasActivas(estado.datos?.boletasHabilitadas === true))
      .catch(() => setBoletasActivas(false))
  }, [sesion?.opticaId])

  useEffect(() => {
    setMenuAbierto(false)
  }, [sesion?.opticaId])

  // Ctrl+K abre la busqueda global desde cualquier pantalla.
  useEffect(() => {
    const atajo = (evento: KeyboardEvent) => {
      if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
        evento.preventDefault()
        setBuscadorAbierto(true)
      }
    }
    window.addEventListener('keydown', atajo)
    return () => window.removeEventListener('keydown', atajo)
  }, [])

  const salir = () => {
    cerrar()
    navegar('/login', { replace: true })
  }

  const esAdmin = sesion?.rol === 'ADMIN_OPTICA' || esMaster
  const esTecnologo = sesion?.rol === 'TECNOLOGO'
  // Un admin que atiende no necesita las dos navegaciones a la vez: el meson y
  // el libro completo ya cubren su operacion. Las vistas "Mis ..." son del
  // tecnologo puro, para no duplicar entradas en el menu.
  const soloClinico = esTecnologo
  const visibles = administracion.filter((enlace) => {
    if (enlace.soloMaster) return esMaster
    if (enlace.soloAdmin) return esAdmin
    return true
  })
  const operacionVisible = operacion.filter((enlace) => {
    // El tecnologo no opera mostrador, taller ni caja: solo agenda y recetas.
    if (enlace.soloMostrador) return !esTecnologo
    // Las vistas clinicas son de quien atiende. El master no las ve: la ficha
    // clinica es reservada (Ley 20.584 art. 13) y el master no tiene rol
    // clinico ni base de licitud para datos sensibles de salud.
    if (enlace.soloTecnologo) return soloClinico
    return true
  }).filter((enlace) => {
    // Boletas solo aparece si la optica activo el modulo en Ajustes.
    if (enlace.soloConBoletas) return boletasActivas
    return true
  })

  const etiquetaRol =
    sesion?.rol === 'MASTER'
      ? 'Administrador master'
      : sesion?.rol === 'ADMIN_OPTICA'
        ? 'Administrador'
        : sesion?.rol === 'TECNOLOGO'
          ? 'Tecnólogo'
          : 'Vendedor'

  const claseEnlace = ({ isActive }: { isActive: boolean }) =>
    `relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition ${
      isActive
        ? 'bg-brand-50 text-brand-700 before:absolute before:left-0 before:top-1/2 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r before:bg-brand-600'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  const claseIcono = (isActive: boolean) =>
    `h-[18px] w-[18px] shrink-0 ${isActive ? 'text-brand-600' : 'text-slate-400'}`

  const navegacion = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
      <p className="px-2 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
        Operación
      </p>
      {operacionVisible.map(({ ruta, etiqueta, Icono }) => (
        <NavLink key={ruta} to={ruta} className={claseEnlace} onClick={() => setMenuAbierto(false)}>
          {({ isActive }) => (
            <>
              <Icono className={claseIcono(isActive)} />
              {etiqueta}
            </>
          )}
        </NavLink>
      ))}

      {visibles.length > 0 && (
        <>
          <p className="px-2 pb-1.5 pt-4 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Administración
          </p>
          {visibles.map(({ ruta, etiqueta, Icono, conCandado }) =>
            conCandado ? (
              <button
                key={ruta}
                type="button"
                className={`${claseEnlace({ isActive: false })} w-full text-left`}
                onClick={() => {
                  setMenuAbierto(false)
                  setConfirmarAuditoria(true)
                }}
              >
                <Icono className={claseIcono(false)} />
                {etiqueta}
                <IconoCandado className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>
            ) : (
              <NavLink
                key={ruta}
                to={ruta}
                className={claseEnlace}
                onClick={() => setMenuAbierto(false)}
              >
                {({ isActive }) => (
                  <>
                    <Icono className={claseIcono(isActive)} />
                    {etiqueta}
                  </>
                )}
              </NavLink>
            ),
          )}
        </>
      )}
    </nav>
  )

  const pieUsuario = (
    <div className="border-t border-slate-200 p-3">
      <div className="rounded-lg px-2 py-2">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
            {iniciales(sesion?.nombre ?? 'Enfoca')}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{sesion?.nombre}</p>
            <p className="truncate text-xs text-slate-500">{etiquetaRol}</p>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCambiarPassword(true)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cambiar contraseña"
            title="Cambiar contraseña"
          >
            <IconoCandado className="h-3.5 w-3.5" />
            Contraseña
          </button>
          <button
            type="button"
            onClick={salir}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Salir"
            title="Salir"
          >
            <IconoSalir className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>
      </div>
    </div>
  )

  const tarjetaOptica = (
    <div className="mx-3 mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {esMaster ? 'Óptica activa' : 'Sesión'}
      </p>
      {esMaster ? (
        <div className="mt-1">
          <SelectorOptica />
        </div>
      ) : (
        <p className="mt-1 truncate text-sm font-semibold text-slate-900">
          {sesion?.opticaNombre ?? 'Enfoca'}
        </p>
      )}
      <div className="mt-2 border-t border-slate-200 pt-2">
        <SelectorSucursal />
      </div>
    </div>
  )

  // La suscripcion la contrata y renueva el administrador de la optica: el
  // tecnologo no debe ver el aviso de vencimiento ni el enlace de pago.
  const resumenSuscripcion =
    sesion?.rol === 'ADMIN_OPTICA' && sesion?.opticaId ? <ResumenSuscripcion /> : null

  return (
    <div className="min-h-screen bg-[#f6f8fb]">
      <div className="flex min-h-screen">
        <aside className="no-imprimir sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <div className="flex items-center gap-2.5 px-5 py-5">
            <Isotipo tamano={36} className="shrink-0" logoUrl={logoUrl} color={sesion?.opticaColor} />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-slate-900">Enfoca</p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Ópticas · Chile
              </p>
            </div>
          </div>

          {tarjetaOptica}
          {resumenSuscripcion}
          {navegacion}
          {pieUsuario}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-imprimir sticky top-0 z-30 hidden items-center gap-3 border-b border-slate-200 bg-white/90 px-6 py-2.5 backdrop-blur lg:flex">
            <BotonBuscador onClick={() => setBuscadorAbierto(true)} />
            <div className="ml-auto flex items-center gap-3 text-[11px] text-slate-400">
              <span className="hidden xl:inline">
                <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-semibold">
                  Ctrl N
                </kbd>{' '}
                nueva orden
              </span>
              <span className="hidden xl:inline">
                <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-semibold">
                  Ctrl ↵
                </kbd>{' '}
                confirmar
              </span>
            </div>
          </header>

          <header className="no-imprimir sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100"
              aria-label="Abrir menú"
              onClick={() => setMenuAbierto(true)}
            >
              <IconoMenu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <Isotipo tamano={28} className="shrink-0" logoUrl={logoUrl} color={sesion?.opticaColor} />
              <p className="truncate text-sm font-bold text-slate-900">
                {sesion?.opticaNombre ?? (esMaster ? 'Administración master' : 'Enfoca')}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => setBuscadorAbierto(true)}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Buscar en el sistema"
              >
                <IconoBuscar className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setCambiarPassword(true)}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cambiar contraseña"
              >
                <IconoCandado className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={salir}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Salir"
              >
                <IconoSalir className="h-4 w-4" />
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-6">
            <Outlet />
          </main>
        </div>
      </div>

      <BotonSoporte />

      {menuAbierto && (
        <div className="no-imprimir fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/50"
            onClick={() => setMenuAbierto(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-4">
              <Isotipo tamano={32} className="shrink-0" logoUrl={logoUrl} color={sesion?.opticaColor} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold tracking-tight text-slate-900">
                  Enfoca
                </p>
                <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Ópticas · Chile
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuAbierto(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cerrar menú"
              >
                <IconoCerrar className="h-4 w-4" />
              </button>
            </div>

            <div className="mx-3 mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {esMaster ? 'Óptica activa' : 'Sesión'}
              </p>
              {esMaster ? (
                <div className="mt-1">
                  <SelectorOptica />
                </div>
              ) : (
                <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                  {sesion?.opticaNombre ?? 'Enfoca'}
                </p>
              )}
            </div>

            {resumenSuscripcion}
            {navegacion}
            {pieUsuario}
          </div>
        </div>
      )}

      <Modal
        abierto={confirmarAuditoria}
        titulo="Acceso restringido"
        onCerrar={() => setConfirmarAuditoria(false)}
      >
        <div className="grid gap-4">
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-3">
            <IconoCandado className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">Está por abrir la auditoría de accesos.</p>
              <p className="mt-1">
                Este registro es de solo lectura y contiene datos personales de todas las
                ópticas. Cada consulta queda registrada con su usuario, fecha y dirección IP.
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => setConfirmarAuditoria(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="boton-primario"
              onClick={() => {
                setConfirmarAuditoria(false)
                navegar('/auditoria')
              }}
            >
              <IconoCandado className="h-4 w-4" />
              Abrir auditoría
            </button>
          </div>
        </div>
      </Modal>

      <BuscadorGlobal abierto={buscadorAbierto} onCerrar={() => setBuscadorAbierto(false)} />

      <ModalCambiarPassword
        abierto={cambiarPassword}
        onCerrar={() => setCambiarPassword(false)}
      />
    </div>
  )
}

export default Layout
