# Pruebas de flujo con Playwright

Las pruebas usan Chromium, el frontend real y la API real; no simulan respuestas.
Cubren acceso y cierre de sesión, entrada de un master a una óptica, venta y
abono, taller, libro de recetas, caja, inventario, reportes y reserva pública
confirmada en agenda. No son una cobertura exhaustiva de roles ni operaciones.

**Las pruebas modifican datos persistentes:** crean una venta pagada y entregada,
una receta con folio, un tecnólogo activo con horario y una cita confirmada.
Incrementan los correlativos y afectan caja y reportes. No borran esos registros;
incluso una prueba fallida puede haberlos creado. Use preferentemente una base
local dedicada y un cliente de prueba, nunca datos de producción.

## Preparación

1. Inicie PostgreSQL y el backend local de `Opticas-Back` en el puerto 8080,
   con sus migraciones aplicadas. Compruebe `http://localhost:8080/actuator/health`.
   Las pruebas no inician ni reinician esos servicios.
2. Desde este directorio ejecute `npm install` y `npx playwright install chromium`.
3. Configure las siguientes variables de entorno en PowerShell para la sesión
   actual, sustituyendo los valores por cuentas y datos de prueba existentes:

   ```powershell
   $env:E2E_ADMIN_EMAIL = 'correo-admin-de-prueba'
   $env:E2E_ADMIN_PASSWORD = 'password-de-prueba'
   $env:E2E_MASTER_EMAIL = 'correo-master-de-prueba'
   $env:E2E_MASTER_PASSWORD = 'password-de-prueba'
   $env:E2E_OPTICA_NOMBRE = 'nombre-de-optica-activa'
   $env:E2E_CLIENTE_RUT = 'rut-de-cliente-de-prueba'
   npm run test:e2e
   ```

El administrador debe pertenecer a la óptica del cliente; el master debe poder
entrar en la óptica indicada. Las migraciones de demostración del backend
contienen cuentas, ópticas y clientes que pueden servir para una base local nueva.
La venta utiliza un armazón bajo pedido y no modifica el stock del catálogo.

Playwright inicia Vite en `127.0.0.1:4179` y usa su proxy `/api` hacia
`localhost:8080`. El puerto 4179 debe estar libre. Para ejecutar una sola prueba
use, por ejemplo, `npx playwright test -g "protege las rutas"`. Para explorar
visualmente use `npm run test:e2e:ui`. Los reportes y trazas de errores quedan
en `playwright-report` y `test-results`; pueden contener datos de prueba.
