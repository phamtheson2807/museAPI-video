# Stop the MuseAPI-Video US VPN add-in (Mihomo with the US config only).
# Does NOT stop the tool itself; use stop.ps1 for the tool.
# Stops only the Mihomo process started with mihomo-muse-us.yaml,
# so a Dola Mihomo (if any) keeps running.
$ErrorActionPreference = 'SilentlyContinue'
$targets = Get-CimInstance Win32_Process -Filter "Name='mihomo.exe'" |
  Where-Object { $_.CommandLine -like '*mihomo-muse-us.yaml*' }
if ($targets) {
  foreach ($t in $targets) {
    Stop-Process -Id $t.ProcessId -Force -ErrorAction SilentlyContinue
    Write-Host "Stopped Mihomo (US) PID $($t.ProcessId)."
  }
} else {
  Write-Host 'Mihomo (US) is not running.'
}
