# One-click launcher for the desktop icon "tool MUSE VIDEO VPN".
# Ensures the US VPN (Mihomo 7891) and the tool (8787/18610) are running,
# then opens the tool admin page in Edge.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $root 'open-tool.log'

function Log($msg) {
  $line = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $msg"
  $line | Out-File -FilePath $log -Append -Encoding utf8
}

function Test-Port($p) {
  return [bool](Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)
}

function Wait-Http($url, $seconds) {
  for ($i = 0; $i -lt $seconds; $i++) {
    try {
      $r = Invoke-WebRequest -Uri $url -TimeoutSec 2 -UseBasicParsing
      if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { return $true }
    } catch { }
    Start-Sleep -Seconds 1
  }
  return $false
}

# 1. US VPN
if (-not (Test-Port 7891)) {
  Log 'US VPN not running, starting it...'
  & (Join-Path $root 'start-muse-us-vpn.ps1') -OnlyVpn
} else {
  Log 'US VPN already running.'
}

# 2. Tool
if (-not (Test-Port 8787) -or -not (Test-Port 18610)) {
  Log 'Tool not running, starting it...'
  & (Join-Path $root 'start.ps1')
} else {
  Log 'Tool already running.'
}

# 3. Wait for admin page
if (-not (Wait-Http 'http://127.0.0.1:8787/api/health' 90)) {
  Log 'ERROR: tool did not come up in 90s.'
  exit 1
}
Log 'Tool up, opening Edge.'

# 4. Open Edge to the admin page
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
Start-Process -FilePath $edge -ArgumentList 'http://127.0.0.1:8787'
