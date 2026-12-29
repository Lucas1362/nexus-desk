$ErrorActionPreference = 'Stop'

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir 'backend'
$EnvFile = Join-Path $BackendDir '.env'

# Carregar PORT e HOST do backend/.env (se existir)
$Port = '3000'
$BindHost = '127.0.0.1'
if (Test-Path $EnvFile) {
  Get-Content $EnvFile | ForEach-Object {
    if ($_ -match '^\s*PORT\s*=\s*(\d+)\s*$') { $Port = $Matches[1] }
    if ($_ -match '^\s*HOST\s*=\s*([^\s#]+)\s*$') { $BindHost = $Matches[1] }
  }
}

$TargetUrl = "http://${BindHost}:${Port}"

# Localizar Node.js
$NodeCmd = (Get-Command node -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1)
if (-not $NodeCmd -and (Test-Path 'C:\Program Files\nodejs\node.exe')) {
  $NodeCmd = 'C:\Program Files\nodejs\node.exe'
}
if (-not $NodeCmd) {
  Write-Host 'ERRO: Node.js nao encontrado. Instale o Node.js LTS antes de continuar.' -ForegroundColor Red
  exit 1
}

# Localizar cloudflared
$CloudflaredCmd = (Get-Command cloudflared -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1)
if (-not $CloudflaredCmd -and (Test-Path 'C:\Program Files (x86)\cloudflared\cloudflared.exe')) {
  $CloudflaredCmd = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
}
if (-not $CloudflaredCmd -and (Test-Path 'C:\Program Files\cloudflared\cloudflared.exe')) {
  $CloudflaredCmd = 'C:\Program Files\cloudflared\cloudflared.exe'
}
if (-not $CloudflaredCmd) {
  Write-Host 'ERRO: cloudflared (Cloudflare Tunnel) nao encontrado.' -ForegroundColor Red
  Write-Host 'Instale executando: winget install --id Cloudflare.cloudflared -e --source winget' -ForegroundColor Yellow
  exit 1
}

# Verificar se o servidor ja esta rodando na porta configurada
$StartedServer = $false
$ServerProc = $null

function Test-ApiHealth {
  try {
    $resp = Invoke-WebRequest -UseBasicParsing -Uri "$TargetUrl/api/health" -TimeoutSec 2 -ErrorAction Stop
    return ($resp.StatusCode -eq 200)
  } catch {
    return $false
  }
}

Write-Host ''
Write-Host '================================================' -ForegroundColor Cyan
Write-Host '  Nexus Desk - Hospedagem via Cloudflare Tunnel ' -ForegroundColor Cyan
Write-Host '================================================' -ForegroundColor Cyan

if (-not (Test-ApiHealth)) {
  Write-Host "[1/2] Iniciando servidor Nexus Desk em $TargetUrl ..." -ForegroundColor Green
  $ServerProc = Start-Process -FilePath $NodeCmd -ArgumentList 'src\server.js' -WorkingDirectory $BackendDir -PassThru -NoNewWindow
  $StartedServer = $true

  $ready = $false
  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-ApiHealth) {
      $ready = $true
      break
    }
  }

  if (-not $ready) {
    Write-Host "ERRO: O servidor nao respondeu em $TargetUrl/api/health." -ForegroundColor Red
    if ($ServerProc) { Stop-Process -Id $ServerProc.Id -Force -ErrorAction SilentlyContinue }
    exit 1
  }
  Write-Host "      Servidor pronto em $TargetUrl" -ForegroundColor Green
} else {
  Write-Host "[1/2] Servidor Nexus Desk ja esta ativo em $TargetUrl" -ForegroundColor Yellow
}

Write-Host '[2/2] Abrindo tunel HTTPS publico (copie a URL https://*.trycloudflare.com abaixo)...' -ForegroundColor Green
Write-Host '      Area do Cliente (publica):  <URL>/portal  (a raiz / tambem abre o portal)' -ForegroundColor Cyan
Write-Host '      Area do Suporte (restrita): <URL>/suporte (exige login da equipe de TI)' -ForegroundColor Yellow
Write-Host '      Pressione Ctrl + C para encerrar o tunel e o servidor.' -ForegroundColor DarkGray
Write-Host ''

try {
  & $CloudflaredCmd tunnel --url $TargetUrl
} finally {
  if ($StartedServer -and $ServerProc) {
    Write-Host ''
    Write-Host 'Encerrando servidor local Nexus Desk...' -ForegroundColor Yellow
    Stop-Process -Id $ServerProc.Id -Force -ErrorAction SilentlyContinue
  }
}
