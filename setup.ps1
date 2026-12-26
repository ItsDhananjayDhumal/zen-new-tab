# My New Tab: installs or removes the new tab page for Zen.
# Run it through Install.cmd or Uninstall.cmd.
param(
  [switch]$Uninstall,
  [switch]$Files,        # internal: the part that needs administrator rights
  [string]$ZenDir        # default: where Zen is installed
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not $ZenDir) {
  foreach ($key in 'HKLM:', 'HKCU:') {
    $app = Get-ItemProperty "$key\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\zen.exe" -ErrorAction SilentlyContinue
    if ($app -and $app.Path -and (Test-Path (Join-Path $app.Path 'zen.exe'))) { $ZenDir = $app.Path.TrimEnd('\'); break }
  }
  if (-not $ZenDir) { $ZenDir = Join-Path $env:ProgramFiles 'Zen Browser' }
}
if (-not (Test-Path (Join-Path $ZenDir 'zen.exe'))) { throw "Zen was not found in $ZenDir" }
$prefDir  = Join-Path $ZenDir 'defaults\pref'
$prefFile = Join-Path $prefDir 'my-new-tab-prefs.js'
$cfgFile  = Join-Path $ZenDir 'my-new-tab.cfg'
$pageDir  = Join-Path $ZenDir 'my-new-tab'

# ---------- the files in Zen's program folder ----------
if ($Files) {
  foreach ($old in $prefFile, $cfgFile, $pageDir) { if (Test-Path $old) { Remove-Item $old -Recurse -Force } }
  if (-not $Uninstall) {
    Copy-Item (Join-Path $here 'extension') $pageDir -Recurse
    Copy-Item (Join-Path $here 'helper\my-new-tab.cfg') $cfgFile
    Copy-Item (Join-Path $here 'helper\my-new-tab-prefs.js') $prefFile
  }
  exit 0
}

$others = Get-ChildItem $prefDir -Filter *.js | Where-Object { $_.Name -notin 'my-new-tab-prefs.js', 'tabs-on-top-prefs.js' } |
  Select-String -Pattern 'general\.config\.filename' -List
if (-not $Uninstall -and $others) { throw "Another tool already uses Zen's startup script ($($others[0].Path)). Nothing was changed." }

$options = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$($MyInvocation.MyCommand.Path)`"", '-Files', '-ZenDir', "`"$ZenDir`"")
if ($Uninstall) { $options += '-Uninstall' }
$start = @{ FilePath = 'powershell.exe'; ArgumentList = $options; Wait = $true; PassThru = $true; WindowStyle = 'Hidden' }
$writable = $false
try { $probe = Join-Path $ZenDir 'my-new-tab.tmp'; [IO.File]::WriteAllText($probe, ''); Remove-Item $probe; $writable = $true } catch {}
if (-not $writable) {
  Write-Host 'Windows will ask for permission to change files in Zen''s program folder.'
  $start.Verb = 'RunAs'
}
try { $process = Start-Process @start } catch { throw 'Permission was not given. Nothing was changed.' }
if ($process.ExitCode -ne 0) { throw 'The files in Zen''s program folder could not be changed.' }

Write-Host ''
if ($Uninstall) {
  Write-Host 'My New Tab is removed. Your settings are kept in case you install it again.'
} else {
  Write-Host 'My New Tab is installed.'
}
Write-Host 'Now close every Zen window and open Zen again.'
