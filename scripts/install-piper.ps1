param(
  [string]$Root = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = 'Stop'
$runtime = Join-Path $Root 'runtime\piper'
$venv = Join-Path $runtime 'venv'
$python = Join-Path $venv 'Scripts\python.exe'
$voices = Join-Path $runtime 'voices'

if (-not (Test-Path -LiteralPath $python)) {
  New-Item -ItemType Directory -Force -Path $runtime | Out-Null
  Write-Host 'Criando ambiente Python do Piper...'
  python -m venv $venv
}
if (-not (Test-Path -LiteralPath $python)) {
  throw 'Python venv nao encontrado. Instale Python 3.12 e marque "Add Python to PATH".'
}

$pipWorks = $false
try {
  & $python -m pip --version *> $null
  $pipWorks = ($LASTEXITCODE -eq 0)
} catch {
  $pipWorks = $false
}

if (-not $pipWorks) {
  Write-Host 'Instalando pip no ambiente...'
  & $python -m ensurepip --upgrade
  if ($LASTEXITCODE -ne 0) {
    throw 'Nao foi possivel preparar o pip no venv. Crie o venv manualmente com pip.'
  }
}

Write-Host 'Instalando piper-tts...'
& $python -m pip install --upgrade pip
if ($LASTEXITCODE -ne 0) { throw 'Falha ao atualizar o pip.' }
& $python -m pip install piper-tts
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar piper-tts.' }

Write-Host 'Baixando as vozes (Helena e Faber)...'
& $python (Join-Path $PSScriptRoot 'download_piper_voices.py') $voices
if ($LASTEXITCODE -ne 0) { throw 'Falha ao baixar as vozes do Piper.' }

Write-Host 'Piper local pronto em runtime\piper.'
