import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import LimiteErrores from './components/LimiteErrores'
import { ProveedorSesion } from './lib/SesionContexto'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LimiteErrores>
      <BrowserRouter>
        <ProveedorSesion>
          <App />
        </ProveedorSesion>
      </BrowserRouter>
    </LimiteErrores>
  </React.StrictMode>,
)
