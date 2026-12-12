# MuseAPI-Video US VPN add-in (same pattern as Dola JP proxy)
# - Starts Mihomo (Clash) with US egress on 127.0.0.1:7891
# - Verifies the egress IP is in the US, then starts the tool (start.ps1)
# - Only the tool browser traffic goes through the US proxy; the rest of PC1 stays direct.
# Usage:
#   .\start-muse-us-vpn.ps1           # start US VPN, verify US IP, then start the tool
#   .\start-muse-us-vpn.ps1 -OnlyVpn  # start + verify US VPN only, do not start the tool
param(
  [switch]$OnlyVpn
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$mihomoDir = Join-Path $root 'mihomo'
$exe = Join-Path $mihomoDir 'mihomo.exe'
$config = Join-Path $root 'mihomo-muse-us.yaml'
$port = 7891
$proxy = "http://127.0.0.1:$port"
$log = Join-Path $root 'muse-us-vpn.log'
$mihomoLog = Join-Path $mihomoDir 'mihomo.log'
$mihomoVersion = 'v1.19.34'
$mihomoUrl = "https://github.com/MetaCubeX/mihomo/releases/download/$mihomoVersion/mihomo-windows-amd64-compatible-$mihomoVersion.zip"

function Log($msg) {
  $line = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $msg"
  $line | Out-File -FilePath $log -Append -Encoding utf8
  Write-Host $line
}

function Test-Port($p) {
  return [bool](Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)
}

function Start-Detached($exePath, $argLine, $workDir, $logFile) {
  $cmd = "$env:ComSpec /c cd /d `"$workDir`" && `"$exePath`" $argLine >> `"$logFile`" 2>&1"
  $startup = ([wmiclass]'Win32_ProcessStartup').CreateInstance()
  $startup.ShowWindow = 0
  $res = ([wmiclass]'Win32_Process').Create($cmd, $workDir, $startup)
  return $res.ReturnValue -eq 0
}

Write-Host ''
Write-Host '=== MuseAPI-Video US VPN ===' -ForegroundColor Cyan
Write-Host ''

if (-not (Test-Path $config)) {
  Log "ERROR: missing config $config"
  exit 1
}

# ---------- 1. Mihomo binary (download once) ----------
if (-not (Test-Path $exe)) {
  Log "Mihomo not found, downloading $mihomoVersion ..."
  New-Item -ItemType Directory -Force -Path $mihomoDir | Out-Null
  $zip = Join-Path $mihomoDir 'mihomo.zip'
  curl.exe -fsSL -L -o $zip $mihomoUrl
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $zip)) {
    Invoke-WebRequest -Uri $mihomoUrl -OutFile $zip -UseBasicParsing
  }
  Expand-Archive -Path $zip -DestinationPath $mihomoDir -Force
  Remove-Item $zip -Force
  $found = Get-ChildItem $mihomoDir -Filter *.exe | Select-Object -First 1
  if ($found -and $found.Name -ne 'mihomo.exe') {
    Move-Item $found.FullName $exe -Force
  }
  if (-not (Test-Path $exe)) {
    Log 'ERROR: Mihomo download failed, no exe found.'
    exit 1
  }
  Log 'Mihomo downloaded.'
} else {
  Log 'Mihomo binary ready.'
}

# ---------- 2. Start Mihomo (skip if port already listening) ----------
if (Test-Port $port) {
  Log "Port $port already listening, Mihomo already running."
} else {
  Log "Starting Mihomo with US config (port $port) ..."
  $ok = Start-Detached $exe "-f `"$config`"" $mihomoDir $mihomoLog
  if (-not $ok) {
    Log 'ERROR: failed to start Mihomo.'
    exit 1
  }
  $up = $false
  for ($i = 0; $i -lt 60; $i++) {
    if (Test-Port $port) { $up = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $up) {
    Log "ERROR: port $port did not open in 60s, see $mihomoLog"
    exit 1
  }
  Log "Mihomo listening on 127.0.0.1:$port"
}

# ---------- 3. Find a node whose REAL egress is in the US ----------
$ctl = 'http://127.0.0.1:9091'
$us = $false
$ipInfo = $null
$usNode = $null
$nodes = @()
for ($w = 0; $w -lt 15; $w++) {
  try {
    $proxiesJson = Join-Path $mihomoDir 'proxies.json'
    curl.exe -sS --max-time 10 -o $proxiesJson "$ctl/proxies"
    $groups = (Get-Content -Path $proxiesJson -Raw -Encoding UTF8) | ConvertFrom-Json
    $nodes = @($groups.proxies.US.all)
    if ($nodes.Count -gt 0) { break }
  } catch {
    if ($w -eq 14) {
      Log "ERROR: cannot read Mihomo controller at $ctl"
      exit 1
    }
  }
  Start-Sleep -Seconds 2
}
Log "US group members: $($nodes.Count)"

$try = 0
$tmpJson = Join-Path $mihomoDir 'select-node.json'
foreach ($n in $nodes) {
  if ($try -ge 25) { break }
  $try++
  try {
    $payload = (@{ name = $n } | ConvertTo-Json -Compress)
    [System.IO.File]::WriteAllText($tmpJson, $payload, [System.Text.UTF8Encoding]::new($false))
    curl.exe -sS -X PUT -H 'Content-Type: application/json' --data-binary "@$tmpJson" --max-time 10 "$ctl/proxies/US" | Out-Null
    Start-Sleep -Seconds 1
    $r = curl.exe --proxy $proxy -s --max-time 10 'http://ip-api.com/json/?fields=status,country,countryCode,query'
    if ($r) {
      $ipInfo = $r | ConvertFrom-Json
      Log "Node $n -> $($ipInfo.countryCode) $($ipInfo.query)"
      if ($ipInfo.status -eq 'success' -and $ipInfo.countryCode -eq 'US') {
        $museCode = curl.exe --proxy $proxy -s -o NUL -w '%{http_code}' --max-time 10 'https://muse.ai/'
        if ($museCode -eq '200') {
          $us = $true; $usNode = $n; break
        }
        Log "Node $n -> muse.ai HTTP $museCode, trying next..."
      }
    }
  } catch {
    Log "Node $n -> no answer"
  }
}

if (-not $us) {
  Log "ERROR: no US egress node found in first $try nodes. Mihomo stays running; retry later or use a paid US proxy."
  Log "Last check: $($ipInfo | ConvertTo-Json -Compress)"
  exit 1
}

Log "US egress OK: node $usNode -> $($ipInfo.query) ($($ipInfo.country)) via 127.0.0.1:$port"
Log 'Next step: set the Muse account proxy to http://127.0.0.1:7891 in the tool admin page.'

# ---------- 4. Start the tool ----------
if ($OnlyVpn) {
  Log 'OnlyVpn: tool NOT started.'
  exit 0
}
Log 'Starting the tool (start.ps1) ...'
& (Join-Path $root 'start.ps1')
