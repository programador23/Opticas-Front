import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Permite el acceso a traves de tuneles (cloudflared/ngrok) en desarrollo.
    // Sin esto Vite responde 403 a cualquier Host que no sea localhost.
    allowedHosts: ['.trycloudflare.com', '.ngrok-free.app', '.loca.lt'],
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
