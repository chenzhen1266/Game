# 一条命令：起公网隧道 + 生成二维码
# 用法:
#   powershell -ExecutionPolicy Bypass -File scripts\tunnel.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\tunnel.ps1 -Url https://已有地址/
param(
  [string]$Url = '',
  [int]$Port = 4178
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$bin = Join-Path $root 'artifacts\bin\cloudflared.exe'
$log = Join-Path $root 'artifacts\tunnel-out.log'

function New-Qr([string]$target) {
  $out = Join-Path $root 'artifacts\share'
  & python (Join-Path $root 'scripts\make-qr.py') $target $out
  Write-Host ''
  Write-Host '  链接: ' -NoNewline; Write-Host $target -ForegroundColor Cyan
  Write-Host '  二维码: ' -NoNewline; Write-Host (Join-Path $out 'qr.png') -ForegroundColor Green
  Write-Host '  分享卡片: ' -NoNewline; Write-Host (Join-Path $out 'qr-card.png') -ForegroundColor Green
}

function Wait-Pattern($job, $pattern, $seconds) {
  for ($i = 0; $i -lt $seconds; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Path $log) {
      $m = Select-String -Path $log -Pattern $pattern | Select-Object -First 1
      if ($m) { return $m.Matches[0].Value }
    }
    if ($job.State -eq 'Failed' -or $job.State -eq 'Completed') { return $null }
  }
  return $null
}

if ($Url) { New-Qr $Url; exit 0 }

if (-not (Test-Path $bin)) {
  Write-Host '首次运行，正在下载 cloudflared ...'
  New-Item -ItemType Directory -Force -Path (Split-Path $bin) | Out-Null
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile $bin -UseBasicParsing
}

try {
  $null = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 3
} catch {
  Write-Host "本地预览没在跑，先执行: node scripts\serve.cjs" -ForegroundColor Yellow
  exit 1
}

$job = $null
$public = $null

# 方案 A: Cloudflare 快速隧道（不限时，但高峰可能 429）
if (Test-Path $log) { Remove-Item $log -Force }
Write-Host '尝试 Cloudflare 隧道 ...'
$job = Start-Job -ScriptBlock {
  param($b, $p, $l)
  & $b tunnel --url "http://127.0.0.1:$p" --no-autoupdate 2>&1 | Tee-Object -FilePath $l
} -ArgumentList $bin, $Port, $log
$public = Wait-Pattern $job 'https://[a-z0-9-]+\.trycloudflare\.com' 30

# 方案 B: pinggy（Cloudflare 被限流时的备选，免费隧道 60 分钟）
if (-not $public) {
  Write-Host 'Cloudflare 暂不可用，改用 pinggy 隧道（有效期 60 分钟）...' -ForegroundColor Yellow
  if ($job) { Stop-Job $job -ErrorAction SilentlyContinue; Remove-Job $job -Force -ErrorAction SilentlyContinue }
  if (Test-Path $log) { Remove-Item $log -Force }
  $job = Start-Job -ScriptBlock {
    param($p, $l)
    & ssh -p 443 -R0:127.0.0.1:$p -o StrictHostKeyChecking=no -o UserKnownHostsFile=NUL -o ServerAliveInterval=30 -T a.pinggy.io 2>&1 | Tee-Object -FilePath $l
  } -ArgumentList $Port, $log
  $public = Wait-Pattern $job 'https://[a-z0-9-]+\.run\.pinggy-free\.link' 30
}

if (-not $public) {
  Write-Host '两种隧道都没起来，请稍后重试，或用 -Url 参数直接为已有地址生成二维码。' -ForegroundColor Red
  if ($job) { Receive-Job $job | Select-Object -Last 5; Remove-Job $job -Force }
  exit 1
}

New-Qr $public
Write-Host ''
Write-Host '隧道运行中，这个窗口不要关。Ctrl+C 结束，链接会失效。' -ForegroundColor DarkGray
try { Wait-Job $job | Out-Null; Receive-Job $job } finally { Remove-Job $job -Force }
