import { Navigate, Route, Routes } from 'react-router-dom'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useSesion } from './lib/SesionContexto'
import { Cargando } from './components/Comunes'
import { obtenerDisponibilidadBoletas } from './services/apiDte'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import MesonPage from './pages/MesonPage'
import TallerBoardPage from './pages/TallerBoardPage'
import VentasPage from './pages/VentasPage'
import LibroRecetasPage from './pages/LibroRecetasPage'
import RecetasTecnologoPage from './pages/RecetasTecnologoPage'
import MisFichasPage from './pages/MisFichasPage'
import InicioTecnologoPage from './pages/InicioTecnologoPage'
import InventarioCajaPage from './pages/InventarioCajaPage'
import BoletasPage from './pages/BoletasPage'
import AgendaPage from './pages/AgendaPage'
import ReportesPage from './pages/ReportesPage'
import AuditoriaPage from './pages/AuditoriaPage'
import OpticasPage from './pages/OpticasPage'
import UsuariosPage from './pages/UsuariosPage'
import MiOpticaPage from './pages/MiOpticaPage'
import InicioPage from './pages/InicioPage'
import PlanesPage from './pages/PlanesPage'
import PagoPage from './pages/PagoPage'
import ReservaPublicaPage from './pages/ReservaPublicaPage'
import RegistroPage from './pages/RegistroPage'

const RutaProtegida = ({ children }: { children: ReactNode }) => {
  const { autenticado } = useSesion()
  if (!autenticado) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

/** El master sin optica elegida solo puede administrar opticas. */
const RutaConOptica = ({ children }: { children: ReactNode }) => {
  const { sesion, esMaster } = useSesion()
  if (esMaster && sesion?.opticaId == null) {
    return <Navigate to="/opticas" replace />
  }
  return <>{children}</>
}

/**
 * Rutas de mostrador (meson, taller, caja). El tecnologo no las opera: se le
 * redirige a su agenda.
 */
const RutaDeMostrador = ({ children }: { children: ReactNode }) => {
  const { sesion } = useSesion()
  if (sesion?.rol === 'TECNOLOGO') {
    return <Navigate to="/agenda" replace />
  }
  return <>{children}</>
}

/**
 * Las boletas solo existen si la optica activo el modulo en Ajustes. Sin el
 * interruptor la ruta redirige al meson: no tiene sentido mostrar una tabla
 * vacia de un modulo apagado.
 */
const RutaConBoletas = ({ children }: { children: ReactNode }) => {
  const [activas, setActivas] = useState<boolean | null>(null)

  useEffect(() => {
    obtenerDisponibilidadBoletas()
      .then((estado) => setActivas(estado.habilitadas === true))
      .catch(() => setActivas(false))
  }, [])

  if (activas === null) return <Cargando texto="Cargando…" />
  if (!activas) return <Navigate to="/meson" replace />
  return <>{children}</>
}

/** La auditoria es global y solo la consulta el master. */
const RutaDeMaster = ({ children }: { children: ReactNode }) => {
  const { esMaster } = useSesion()
  if (!esMaster) {
    return <Navigate to="/meson" replace />
  }
  return <>{children}</>
}

/**
 * Vistas clinicas. El master queda fuera: la ficha clinica es reservada
 * (Ley 20.584 art. 13) y el master no tiene rol clinico. El admin entra solo
 * si ademas atiende (tiene profesional propio).
 */
const RutaClinica = ({ children }: { children: ReactNode }) => {
  const { sesion } = useSesion()
  if (sesion?.rol === 'MASTER') {
    return <Navigate to="/opticas" replace />
  }
  if (sesion?.rol === 'ADMIN_OPTICA' && sesion.profesionalId == null) {
    return <Navigate to="/meson" replace />
  }
  return <>{children}</>
}

/**
 * La suscripcion la contrata y renueva el administrador de la optica. El
 * tecnologo no tiene acceso al pago.
 */
const RutaDeSuscripcion = ({ children }: { children: ReactNode }) => {
  const { sesion, esMaster } = useSesion()
  if (!esMaster && sesion?.rol !== 'ADMIN_OPTICA') {
    return <Navigate to={sesion?.rol === 'TECNOLOGO' ? '/inicio' : '/meson'} replace />
  }
  return <>{children}</>
}

/** Solo el administrador de la optica y el master gestionan usuarios. */
const RutaDeAdmin = ({ children }: { children: ReactNode }) => {
  const { sesion, esMaster } = useSesion()
  if (!esMaster && sesion?.rol !== 'ADMIN_OPTICA') {
    return <Navigate to={sesion?.rol === 'TECNOLOGO' ? '/inicio' : '/meson'} replace />
  }
  return <>{children}</>
}

const App = () => {
  const { autenticado, esMaster, sesion } = useSesion()
  const destinoInicial =
    sesion?.rol === 'TECNOLOGO'
      ? '/inicio'
      : esMaster && sesion?.opticaId == null
        ? '/opticas'
        : '/inicio-general'

  return (
    <Routes>
      <Route path="/agenda/:slug" element={<ReservaPublicaPage />} />
      <Route
        path="/registro"
        element={autenticado ? <Navigate to={destinoInicial} replace /> : <RegistroPage />}
      />
      <Route
        path="/login"
        element={autenticado ? <Navigate to={destinoInicial} replace /> : <LoginPage />}
      />
      <Route
        path="/"
        element={
          <RutaProtegida>
            <Layout />
          </RutaProtegida>
        }
      >
        <Route index element={<Navigate to={destinoInicial} replace />} />
        <Route
          path="inicio-general"
          element={
            <RutaConOptica>
              <InicioPage />
            </RutaConOptica>
          }
        />
        <Route
          path="meson"
          element={
            <RutaConOptica>
              <RutaDeMostrador>
                <MesonPage />
              </RutaDeMostrador>
            </RutaConOptica>
          }
        />
        <Route
          path="taller"
          element={
            <RutaConOptica>
              <RutaDeMostrador>
                <TallerBoardPage />
              </RutaDeMostrador>
            </RutaConOptica>
          }
        />
        <Route
          path="ventas"
          element={
            <RutaConOptica>
              <RutaDeMostrador>
                <VentasPage />
              </RutaDeMostrador>
            </RutaConOptica>
          }
        />
        <Route
          path="libro-recetas"
          element={
            <RutaConOptica>
              <LibroRecetasPage />
            </RutaConOptica>
          }
        />
        <Route
          path="mis-recetas"
          element={
            <RutaConOptica>
              <RutaClinica>
                <RecetasTecnologoPage />
              </RutaClinica>
            </RutaConOptica>
          }
        />
        <Route
          path="mis-fichas"
          element={
            <RutaConOptica>
              <RutaClinica>
                <MisFichasPage />
              </RutaClinica>
            </RutaConOptica>
          }
        />
        <Route
          path="inicio"
          element={
            <RutaConOptica>
              <RutaClinica>
                <InicioTecnologoPage />
              </RutaClinica>
            </RutaConOptica>
          }
        />
        <Route
          path="inventario-caja"
          element={
            <RutaConOptica>
              <RutaDeMostrador>
                <InventarioCajaPage />
              </RutaDeMostrador>
            </RutaConOptica>
          }
        />
        <Route
          path="boletas"
          element={
            <RutaConOptica>
              <RutaDeMostrador>
                <RutaConBoletas>
                  <BoletasPage />
                </RutaConBoletas>
              </RutaDeMostrador>
            </RutaConOptica>
          }
        />
        <Route
          path="agenda"
          element={
            <RutaConOptica>
              <AgendaPage />
            </RutaConOptica>
          }
        />
        <Route
          path="reportes"
          element={
            <RutaConOptica>
              <RutaDeAdmin>
                <ReportesPage />
              </RutaDeAdmin>
            </RutaConOptica>
          }
        />
        <Route
          path="auditoria"
          element={
            <RutaDeMaster>
              <AuditoriaPage />
            </RutaDeMaster>
          }
        />
        <Route
          path="opticas"
          element={
            <RutaDeAdmin>
              <OpticasPage />
            </RutaDeAdmin>
          }
        />
        <Route
          path="usuarios"
          element={
            <RutaConOptica>
              <RutaDeAdmin>
                <UsuariosPage />
              </RutaDeAdmin>
            </RutaConOptica>
          }
        />
        <Route
          path="mi-optica"
          element={
            <RutaConOptica>
              <RutaDeAdmin>
                <MiOpticaPage />
              </RutaDeAdmin>
            </RutaConOptica>
          }
        />
        <Route path="planes" element={<PlanesPage />} />
        <Route
          path="pago"
          element={
            <RutaConOptica>
              <RutaDeSuscripcion>
                <PagoPage />
              </RutaDeSuscripcion>
            </RutaConOptica>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to={autenticado ? destinoInicial : '/login'} replace />} />
    </Routes>
  )
}

export default App
