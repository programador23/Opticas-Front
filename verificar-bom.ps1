# Verifica que ningun archivo de codigo tenga BOM (marca de orden de bytes).
#
# Un BOM al inicio de un archivo rompe herramientas que no lo esperan y
# ensucia los diffs. Este script lo detecta antes de subir.
#
# Uso:  .\verificar-bom.ps1
# Sale con codigo 1 si encuentra algun archivo afectado.

$ErrorActionPreference = 'Stop'

$extensiones = @('*.ts', '*.tsx', '*.css', '*.json', '*.html', '*.md')
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$afectados = @()

foreach ($extension in $extensiones) {
    Get-ChildItem -Path $raiz -Recurse -Filter $extension -File |
        Where-Object { $_.FullName -notmatch '\\dist\\|\\.git\\|\\node_modules\\' } |
        ForEach-Object {
            $bytes = [System.IO.File]::ReadAllBytes($_.FullName)
            if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
                $afectados += $_.FullName.Replace("$raiz\", '')
            }
        }
}

if ($afectados.Count -eq 0) {
    Write-Host 'Sin BOM: todos los archivos estan en UTF-8 sin marca.' -ForegroundColor Green
    exit 0
}

Write-Host "Archivos con BOM ($($afectados.Count)):" -ForegroundColor Red
$afectados | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
Write-Host ''
Write-Host 'Para corregirlos, guarde cada archivo como UTF-8 sin BOM.' -ForegroundColor Yellow
exit 1
