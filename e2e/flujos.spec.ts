import { expect, test, type Page } from '@playwright/test'

function variable(nombre: string): string {
  const valor = process.env[nombre]
  if (!valor) throw new Error(`Configure la variable ${nombre} antes de ejecutar esta prueba.`)
  return valor
}

async function ingresar(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByRole('textbox', { name: 'Contraseña', exact: true }).fill(password)
  const respuestaLogin = page.waitForResponse(
    (respuesta) => respuesta.url().includes('/api/auth/login') && respuesta.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  const respuesta = await respuestaLogin
  expect(respuesta.ok()).toBeTruthy()
}

async function ingresarAdmin(page: Page) {
  await ingresar(page, variable('E2E_ADMIN_EMAIL'), variable('E2E_ADMIN_PASSWORD'))
  await page.goto('/meson')
  await expect(page.getByRole('heading', { name: 'Mesón', exact: true })).toBeVisible()
}

test('prepara el ticket y muestra solo el comprobante al imprimir', async ({ page }) => {
  await page.route('**/api/ordenes/*/ticket.png*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
        'base64',
      ),
    }),
  )

  await page.goto('/login')
  await page.evaluate(() => {
    localStorage.removeItem('optica.impresion-automatica')
    Object.assign(window, { printLlamado: false })
    window.print = () => {
      Object.assign(window, { printLlamado: true })
    }
  })

  const resultado = await page.evaluate(async () => {
    const modulo = await import('/src/lib/ticket.ts')
    const activa = modulo.impresionAutomaticaActiva()
    await modulo.imprimirTicket(123, 456)
    await new Promise((resolve) => setTimeout(resolve, 350))
    const hoja = document.getElementById('ticket-impresion')
    return {
      activa,
      printLlamado: (window as typeof window & { printLlamado: boolean }).printLlamado,
      hojaPresente: hoja !== null,
      hojaTieneImagen: hoja?.querySelector('img') !== null,
    }
  })

  expect(resultado).toEqual({
    activa: false,
    printLlamado: true,
    hojaPresente: true,
    hojaTieneImagen: true,
  })

  await page.evaluate(() => {
    document.body.innerHTML =
      '<main><div class="no-imprimir">menu</div><div class="comprobante">Comprobante prueba</div></main>'
  })
  await page.emulateMedia({ media: 'print' })
  const comprobanteVisible = await page
    .locator('.comprobante')
    .evaluate((elemento) => getComputedStyle(elemento).visibility)
  const menuVisible = await page
    .locator('.no-imprimir')
    .evaluate((elemento) => getComputedStyle(elemento).display)

  expect(comprobanteVisible).toBe('visible')
  expect(menuVisible).toBe('none')
})

test('protege las rutas sin sesión', async ({ page }) => {
  await page.goto('/meson')
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/taller')
  await expect(page).toHaveURL(/\/login$/)
})

test('permite iniciar y cerrar sesión', async ({ page }) => {
  await ingresarAdmin(page)
  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/taller')
  await expect(page).toHaveURL(/\/login$/)
})

test('master consulta ópticas e ingresa a una óptica', async ({ page }) => {
  await ingresar(page, variable('E2E_MASTER_EMAIL'), variable('E2E_MASTER_PASSWORD'))
  await expect(page.getByRole('heading', { name: 'Ópticas', exact: true })).toBeVisible()
  const fila = page.getByRole('row').filter({ hasText: variable('E2E_OPTICA_NOMBRE') })
  await expect(fila).toHaveCount(1)
  await fila.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Mesón', exact: true })).toBeVisible()
})

test('venta, taller, libro, caja y reportes', async ({ page }) => {
  await ingresarAdmin(page)
  await page.getByLabel('RUT del cliente').fill(variable('E2E_CLIENTE_RUT'))
  const recetas = page.waitForResponse((response) =>
    /\/api\/clientes\/\d+\/recetas-vigentes$/.test(response.url()) && response.request().method() === 'GET',
  )
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Cambiar', exact: true })).toBeVisible()
  const respuestaRecetas = await recetas
  expect(respuestaRecetas.ok()).toBeTruthy()
  const recetasDisponibles: unknown = await respuestaRecetas.json()
  expect(Array.isArray(recetasDisponibles)).toBeTruthy()

  if (Array.isArray(recetasDisponibles) && recetasDisponibles.length === 1) {
    const quitarReceta = page.getByRole('button', { name: 'Quitar', exact: true })
    await expect(quitarReceta).toBeVisible()
    await quitarReceta.click()
  }
  await page.getByRole('button', { name: 'Ingresar receta nueva' }).click()
  await page.getByPlaceholder('Dr. Nombre Apellido').fill('Profesional prueba E2E')
  const descripcion = `E2E ${Date.now()}`
  await page.getByLabel('Descripción del armazón bajo pedido').fill(descripcion)
  await page.getByLabel('Precio de venta del armazón bajo pedido').fill('10000')
  await page.getByLabel('Costo del armazón bajo pedido').fill('4000')
  await page.getByLabel('Descripción del armazón bajo pedido').locator('..').getByRole('button', { name: 'Agregar' }).click()
  await page.getByLabel('Monto del abono en pesos').fill('10000')
  await page.getByRole('button', { name: 'Agregar abono' }).click()
  await page.getByRole('button', { name: 'Confirmar venta y generar folio' }).click()
  const aviso = page.getByRole('status').filter({ hasText: 'Venta confirmada:' })
  await expect(aviso).toBeVisible()
  const mensaje = await aviso.innerText()
  const datos = /orden N° (\d+) con folio MINSAL (\d+)/.exec(mensaje)
  expect(datos, `Respuesta inesperada: ${mensaje}`).not.toBeNull()
  const [, numero, folio] = datos!

  await page.getByRole('link', { name: 'Taller' }).click()
  const orden = page.locator('article').filter({ hasText: descripcion })
  await expect(orden).toContainText(`N° ${numero}`)
  await orden.getByRole('button', { name: 'En biselado' }).click()
  await expect(orden).toContainText('En biselado')
  await orden.getByRole('button', { name: 'Listo para entrega' }).click()
  await expect(orden).toContainText('Listo para entrega')
  await orden.getByRole('button', { name: 'Entregado' }).click()
  await expect(orden).toContainText('Entregado')

  await page.getByRole('link', { name: 'Libro de Recetas' }).click()
  await expect(page.getByRole('heading', { name: 'Libro de Recetas MINSAL' })).toBeVisible()
  const libro = page.getByRole('main')
  await libro.locator('input[type="number"]').first().fill(folio)
  const receta = libro.getByRole('row').filter({ has: page.getByRole('cell', { name: folio, exact: true }) })
  await expect(receta).toBeVisible()
  await receta.getByRole('button', { name: 'Ver', exact: true }).click()
  await expect(page.getByRole('heading', { name: `Comprobante folio ${folio}` })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).first().click()

  await page.getByRole('link', { name: 'Inventario y Caja' }).click()
  await expect(page.getByRole('heading', { name: 'Inventario y Caja' })).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: `N° ${numero}` }).first()).toBeVisible()
  await page.getByPlaceholder('Buscar marca, modelo o SKU').fill('E2E-ningun-producto')
  await expect(page.getByText('No hay productos que coincidan con el filtro.')).toBeVisible()
  await page.getByRole('button', { name: 'Mes', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Caja del mes' })).toBeVisible()

  await page.getByRole('link', { name: 'Reportes' }).click()
  await expect(page.getByRole('heading', { name: 'Márgenes y costos reales' })).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: `N° ${numero}` })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Gráfico de Ventas. Cambiar a Costos' })).toBeVisible()
  await page.getByRole('button', { name: 'Gráfico de Ventas. Cambiar a Costos' }).click()
  await expect(page.getByRole('button', { name: 'Gráfico de Costos. Cambiar a Utilidad' })).toBeVisible()
})

test('agenda: crear profesional, reservar públicamente y confirmar cita', async ({ page, browser }) => {
  await ingresarAdmin(page)
  await page.getByRole('link', { name: 'Agenda', exact: true }).click()
  const enlace = page.getByRole('link', { name: 'Copiar enlace de reserva y abrirlo en otra pestaña' })
  await expect(enlace).toBeVisible()
  const rutaPublica = await enlace.getAttribute('href')
  expect(rutaPublica).toBeTruthy()

  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const fecha = new Date(`${hoy}T12:00:00Z`)
  fecha.setUTCDate(fecha.getUTCDate() + 2)
  const dia = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][fecha.getUTCDay()]
  const fechaIso = fecha.toISOString().slice(0, 10)
  const nombre = `Tecnologo E2E ${Date.now()}`
  const paciente = `Paciente E2E ${Date.now()}`
  await page.getByRole('button', { name: 'Tecnólogos y horarios' }).click()
  await page.getByRole('button', { name: 'Agregar tecnólogo' }).click()
  await page.getByLabel('Nombre del tecnólogo').fill(nombre)
  await page.locator('fieldset > div').filter({ hasText: dia }).getByRole('button', { name: 'Bloque' }).click()
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText(nombre, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()

  const contextoPublico = await browser.newContext({ timezoneId: 'America/Santiago' })
  const publica = await contextoPublico.newPage()
  try {
    await publica.goto(rutaPublica!)
    await expect(publica.getByRole('heading', { name: 'Reserva tu hora' })).toBeVisible()
    await publica.getByLabel('Fecha').fill(fechaIso)
    await publica.getByLabel('Tecnólogo médico').selectOption({ label: `${nombre} · 30 min` })
    const hora = publica.getByLabel('Hora disponible')
    await expect(hora.locator('option')).not.toHaveCount(1)
    const primeraHora = await hora.locator('option').nth(1).getAttribute('value')
    expect(primeraHora).toBeTruthy()
    await hora.selectOption(primeraHora!)
    await publica.getByLabel('Nombre completo').fill(paciente)
    await publica.getByLabel('Teléfono').fill('912345678')
    await publica.getByRole('button', { name: 'Reservar hora' }).click()
    await expect(publica.getByRole('status')).toContainText('Tu cita quedó agendada')
  } finally {
    await contextoPublico.close()
  }

  await page.getByLabel('Día', { exact: true }).fill(fechaIso)
  const cita = page.locator('article').filter({ hasText: paciente })
  await expect(cita).toContainText(nombre)
  await cita.getByRole('button', { name: 'Confirmar', exact: true }).click()
  await expect(cita).toContainText('Confirmada')
})
