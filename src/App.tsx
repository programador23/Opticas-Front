import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useSesion } from './lib/SesionContexto'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import MesonPage from './pages/MesonPage'
import TallerBoardPage from './pages/TallerBoardPage'
import LibroRecetasPage from './pages/LibroRecetasPage'
import InventarioCajaPage from './pages/InventarioCajaPage'
import AgendaPage from './pages/AgendaPage'
import ReportesPage from './pages/ReportesPage'
import OpticasPage from './pages/OpticasPage'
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

const App = () => {
  const { autenticado, esMaster, sesion } = useSesion()
  const destinoInicial = esMaster && sesion?.opticaId == null ? '/opticas' : '/meson'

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
          path="meson"
          element={
            <RutaConOptica>
              <MesonPage />
            </RutaConOptica>
          }
        />
        <Route
          path="taller"
          element={
            <RutaConOptica>
              <TallerBoardPage />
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
          path="inventario-caja"
          element={
            <RutaConOptica>
              <InventarioCajaPage />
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
              <ReportesPage />
            </RutaConOptica>
          }
        />
        <Route path="opticas" element={<OpticasPage />} />
        <Route path="planes" element={<PlanesPage />} />
        <Route
          path="pago"
          element={
            <RutaConOptica>
              <PagoPage />
            </RutaConOptica>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to={autenticado ? destinoInicial : '/login'} replace />} />
    </Routes>
  )
}

export default App
