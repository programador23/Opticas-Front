// Servidor estatico minimo para Cloud Run (buildpacks) y ejecucion local.
// No usa dependencias: solo modulos nativos de Node.
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(fileURLToPath(new URL('.', import.meta.url)), 'dist')
const PUERTO = Number(process.env.PORT ?? 8080)
const HOST = process.env.HOST ?? '0.0.0.0'

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

const resolverArchivo = async (ruta) => {
  // Evita salir de dist/ con rutas tipo ../../etc/passwd.
  const relativa = normalize(decodeURIComponent(ruta)).replace(/^([/\\])+/, '')
  if (relativa.split(/[/\\]/).includes('..')) return null

  const candidato = join(RAIZ, relativa)
  if (!candidato.startsWith(RAIZ + sep) && candidato !== RAIZ) return null

  try {
    const info = await stat(candidato)
    if (info.isFile()) return candidato
    if (info.isDirectory()) {
      const indice = join(candidato, 'index.html')
      const infoIndice = await stat(indice)
      if (infoIndice.isFile()) return indice
    }
  } catch {
    // no existe: se resuelve como ruta del SPA
  }
  return null
}

const servir = (respuesta, archivo, codigo = 200) => {
  respuesta.writeHead(codigo, {
    'Content-Type': TIPOS[extname(archivo).toLowerCase()] ?? 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
  })
  createReadStream(archivo).pipe(respuesta)
}

const servidor = createServer(async (peticion, respuesta) => {
  const ruta = new URL(peticion.url ?? '/', 'http://localhost').pathname

  if (ruta === '/healthz') {
    respuesta.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
    respuesta.end('ok\n')
    return
  }

  const archivo = await resolverArchivo(ruta)
  if (archivo) {
    servir(respuesta, archivo)
    return
  }

  // Fallback del SPA: cualquier ruta desconocida devuelve index.html.
  const indice = join(RAIZ, 'index.html')
  try {
    await stat(indice)
    servir(respuesta, indice)
  } catch {
    respuesta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    respuesta.end('No se encontro dist/index.html. Ejecute "npm run build".\n')
  }
})

servidor.listen(PUERTO, HOST, () => {
  console.log(`Front escuchando en http://${HOST}:${PUERTO}`)
})
