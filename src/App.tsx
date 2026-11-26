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

const RutaProtegida = ({ children }: { children: ReactNode }) => {
  const { autenticado } = useSesion()
  if (!autenticado) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

const App = () => {
  const { autenticado } = useSesion()

  return (
    <Routes>
      <Route path="/login" element={autenticado ? <Navigate to="/meson" replace /> : <LoginPage />} />
      <Route
        path="/"
        element={
          <RutaProtegida>
            <Layout />
          </RutaProtegida>
        }
      >
        <Route index element={<Navigate to="/meson" replace />} />
        <Route path="meson" element={<MesonPage />} />
        <Route path="taller" element={<TallerBoardPage />} />
        <Route path="libro-recetas" element={<LibroRecetasPage />} />
        <Route path="inventario-caja" element={<InventarioCajaPage />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="reportes" element={<ReportesPage />} />
      </Route>
      <Route path="*" element={<Navigate to={autenticado ? '/meson' : '/login'} replace />} />
    </Routes>
  )
}

export default App
