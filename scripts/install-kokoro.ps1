param(
  [string]$Python = 'python',
  [switch]$SkipModels
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$runtime = Join-Path $root 'runtime\kokoro'
$venv = Join-Path $runtime 'venv'
$venvPython = Join-Path $venv 'Scripts\python.exe'

if (-not (Test-Path -LiteralPath $venvPython)) {
  Write-Host 'Criando o ambiente Python do Kokoro...'
  New-Item -ItemType Directory -Force -Path $runtime | Out-Null
  & $Python -m venv $venv
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar o venv do Kokoro.' }
}

Write-Host 'Instalando os pacotes do Kokoro (versões fixas, sem resolvedor do pip)...'
& $venvPython (Join-Path $PSScriptRoot 'install_kokoro.py')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar os pacotes do Kokoro.' }

if (-not $SkipModels) {
  Write-Host 'Baixando o modelo e as vozes do Kokoro...'
  $models = Join-Path $runtime 'models'
  & $venvPython (Join-Path $PSScriptRoot 'download_kokoro_models.py') $models
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao baixar o modelo do Kokoro.' }
}

Write-Host 'Kokoro local pronto em runtime\kokoro.'
