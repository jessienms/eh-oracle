# assets/icons/icon.svg -> PNG 아이콘 (웹앱 설치용). Edge(또는 Chrome) headless 스크린샷으로 래스터화한다.
# 실행: pwsh tools/make-icons.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$svg = Join-Path $root 'assets/icons/icon.svg'
$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) { throw 'Edge/Chrome not found' }

$tmp = Join-Path ([IO.Path]::GetTempPath()) "eh-icons-$PID"
New-Item -ItemType Directory -Force $tmp | Out-Null
$svgText = Get-Content $svg -Raw
# 이름 = 크기
$targets = @{ 'icon-192.png' = 192; 'icon-512.png' = 512; 'apple-touch-icon.png' = 180 }
foreach ($name in $targets.Keys) {
  $size = $targets[$name]
  $html = Join-Path $tmp "$name.html"
  "<!doctype html><html><body style='margin:0;overflow:hidden'><div style='width:${size}px;height:${size}px'>$($svgText -replace '<svg ', "<svg width='$size' height='$size' ")</div></body></html>" | Set-Content $html -Encoding utf8
  $out = Join-Path $root "assets/icons/$name"
  & $browser --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --user-data-dir="$tmp/profile" `
    --window-size="$size,$size" --screenshot="$out" "file:///$($html -replace '\\','/')" 2>$null | Out-Null
  if (-not (Test-Path $out)) { throw "failed: $name" }
  Write-Host "assets/icons/$name ($size px)"
}
Remove-Item -Recurse -Force $tmp
