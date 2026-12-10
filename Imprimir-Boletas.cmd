@echo off
REM ---------------------------------------------------------------------------
REM Abre Enfoca en Chrome con impresion silenciosa (kiosk-printing).
REM
REM Con este flag, window.print() manda el PDF directo a la impresora
REM predeterminada de Windows, sin dialogo. La termica de 80 mm debe estar
REM configurada como predeterminada.
REM
REM Sin el flag la app sigue funcionando: solo aparece el dialogo de impresion.
REM ---------------------------------------------------------------------------

set "URL=%~1"
if "%URL%"=="" set "URL=https://app.enfoca.cl"

set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if not exist "%CHROME%" (
  echo No se encontro Google Chrome en este equipo.
  echo Instale Chrome o abra Enfoca normalmente desde el navegador.
  pause
  exit /b 1
)

REM --user-data-dir propio: Chrome solo aplica --kiosk-printing si el flag
REM llega al arrancar el proceso. Con el perfil normal, una ventana ya abierta
REM absorbe la URL y el flag se ignora.
start "" "%CHROME%" --kiosk-printing --user-data-dir="%LocalAppData%\Enfoca\Chrome" --no-first-run --no-default-browser-check "%URL%"
