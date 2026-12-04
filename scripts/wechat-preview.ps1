#requires -Version 5.1
<#
.SYNOPSIS
Generate a real WeChat preview for this game's existing build.
.EXAMPLE
.\scripts\wechat-preview.ps1 -AppId wx0123456789abcdef
.NOTES
AppId is optional only when builds/wechat/project.config.json already contains
this game's real AppID (including an official mini-game test account AppID).
touristappid is never sent to the preview endpoint. No upload/publish is run.
#>
[CmdletBinding()]
param(
    [string] $AppId,
    [string] $CliPath,
    [ValidateRange(1, 65535)] [int] $Port
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$project = Join-Path $workspace 'builds\wechat'
$configPath = Join-Path $project 'project.config.json'
$artifacts = Join-Path $workspace 'artifacts'
$runsRoot = Join-Path $artifacts 'wechat-preview'
$attemptPath = Join-Path $artifacts 'wechat-preview-attempt.json'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$runId = (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + [guid]::NewGuid().ToString('N')
$runDirectory = Join-Path $runsRoot $runId
$imagePath = Join-Path $runDirectory 'preview.png'
$infoPath = Join-Path $runDirectory 'preview-info.json'
$logPath = Join-Path $runDirectory 'cli.log'
$status = [ordered]@{
    status = 'STARTED'; runId = $runId; project = $project
    startedAtUtc = [DateTime]::UtcNow.ToString('o'); finishedAtUtc = $null
    appId = $null; imagePath = $null; infoPath = $null; logPath = $null
    cliExitCode = $null; error = $null
}
$canWriteStatus = $false

function Assert-PlainPath([string] $Path) {
    # Refuse junctions/symlinks: this script must not write into another project.
    $cursor = [IO.Path]::GetFullPath($Path)
    while ($cursor) {
        if (Test-Path -LiteralPath $cursor) {
            if ((Get-Item -LiteralPath $cursor -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
                throw "Refusing a linked path: $cursor"
            }
        }
        $parent = [IO.Path]::GetDirectoryName($cursor)
        if ($parent -eq $cursor) { break }
        $cursor = $parent
    }
}

function Save-Attempt {
    $json = $status | ConvertTo-Json -Depth 10
    [IO.File]::WriteAllText((Join-Path $runDirectory 'result.json'), $json, $utf8)
    [IO.File]::WriteAllText($attemptPath, $json, $utf8)
}

function Protect-Output([string] $Text) {
    $clean = $Text -replace '\x1B\[[0-?]*[ -/]*[@-~]', ''
    $clean = $clean -replace '(?i)(Bearer\s+)[A-Za-z0-9._~+/=-]+', '$1[REDACTED]'
    $clean = $clean -replace '(?i)((?:token|secret|password|authorization)["\s]*[:=]\s*["\s]*)[^\s,"}]+', '$1[REDACTED]'
    return $clean
}

function Invoke-DevTools([string[]] $Arguments) {
    # Native stderr can be a non-terminating PowerShell error on Windows PS 5.1.
    # Keep it for diagnosis and classify the full output instead of trusting $? .
    $savedPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $output = @(& $script:resolvedCli @Arguments 2>&1)
        $nativeExit = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $savedPreference
    }
    $text = Protect-Output (($output | ForEach-Object { $_.ToString() }) -join [Environment]::NewLine)
    [IO.File]::AppendAllText($logPath, ($Arguments[0] + [Environment]::NewLine + $text + [Environment]::NewLine), $utf8)
    if ($text) { Write-Host $text }
    return [pscustomobject]@{ ExitCode = $nativeExit; Text = $text }
}

function Assert-CliResult($Result, [string] $Operation) {
    $status.cliExitCode = $Result.ExitCode
    if ($Result.ExitCode -ne 0) {
        throw "$Operation failed with CLI exit code $($Result.ExitCode). See $logPath"
    }
    # This installed CLI can print an error while exiting with code 0.
    # A cross marker on its own is also used for a recoverable startup attempt,
    # so use error text and terminal success/artifact checks instead.
    $failurePattern = '(?im)(\[error\]|\berror\b|\bfailed\b|\bfailure\b|\btimeout\b|\btime\s+out\b|\bdenied\b|\bunauthorized\b|\binvalid\b|\bnot\s+logged\s+in\b|\bnot\s+login\b|\bnot\s+exist\b|\u9519\u8bef|\u5931\u8d25|\u8d85\u65f6|\u65e0\u6743\u9650)'
    if ($Result.Text -match $failurePattern) {
        throw "$Operation reported an error even though CLI exit code was 0. See $logPath"
    }
}

try {
    foreach ($path in @($project, $configPath, $runsRoot, $attemptPath)) { Assert-PlainPath $path }
    [IO.Directory]::CreateDirectory($runDirectory) | Out-Null
    [IO.File]::WriteAllText($logPath, '', $utf8)
    $status.logPath = $logPath
    $canWriteStatus = $true
    Save-Attempt

    if ($PSBoundParameters.ContainsKey('AppId') -and $AppId -cnotmatch '^wx[0-9a-fA-F]{16}$') {
        throw '-AppId must be wx followed by exactly 16 hexadecimal characters.'
    }
    foreach ($name in @('project.config.json', 'game.js', 'game.json')) {
        if (-not (Test-Path -LiteralPath (Join-Path $project $name) -PathType Leaf)) {
            throw "Missing $name in $project. Run npm run build first."
        }
    }
    $originalConfig = [IO.File]::ReadAllText($configPath)
    $config = $originalConfig | ConvertFrom-Json
    if (-not $config.PSObject.Properties['compileType'] -or $config.compileType -ne 'game') {
        throw 'This project.config.json is not a WeChat mini-game (compileType must be game).'
    }
    $targetAppId = if ($PSBoundParameters.ContainsKey('AppId')) { $AppId } elseif ($config.PSObject.Properties['appid']) { [string]$config.appid } else { '' }
    if ($targetAppId -cnotmatch '^wx[0-9a-fA-F]{16}$') {
        throw 'No real AppID is configured for this game. touristappid is local-only and cannot produce a real preview code. Supply the registered AppID for this game or your official MINI-GAME test-account AppID with -AppId. No preview was requested.'
    }
    $targetAppId = $targetAppId.ToLowerInvariant()
    $status.appId = $targetAppId

    if ($CliPath) {
        $candidates = @($CliPath)
    } else {
        $candidates = @()
        # Unicode is constructed so this script also parses correctly in PS 5.1.
        $toolFolder = ([string][char]0x5FAE) + [char]0x4FE1 + 'web' + [char]0x5F00 + [char]0x53D1 + [char]0x8005 + [char]0x5DE5 + [char]0x5177
        foreach ($base in @(${env:ProgramFiles(x86)}, $env:ProgramFiles, 'D:\Program Files')) {
            if ($base) { $candidates += Join-Path $base ("Tencent\$toolFolder\cli.bat") }
        }
        $onPath = Get-Command 'cli.bat' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($onPath) { $candidates += $onPath.Source }
    }
    $script:resolvedCli = $candidates | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
    if (-not $script:resolvedCli) { throw 'WeChat DevTools CLI was not found. Supply -CliPath with its cli.bat path.' }
    $script:resolvedCli = (Resolve-Path -LiteralPath $script:resolvedCli).Path
    # A .bat CLI is interpreted by cmd.exe. Disallow expansion/quote characters.
    foreach ($value in @($script:resolvedCli, $project, $imagePath, $infoPath)) {
        if ($value -match '[%"\r\n]') { throw 'CLI paths cannot contain percent signs, quotes or newlines.' }
    }
    $common = @('--lang', 'en')
    if ($PSBoundParameters.ContainsKey('Port')) { $common += @('--port', [string]$Port) }
    $login = Invoke-DevTools (@('islogin') + $common)
    Assert-CliResult $login 'Login check'
    if ($login.Text -notmatch '"login"\s*:\s*true') {
        throw 'CLI did not confirm login=true. Sign in to WeChat DevTools and enable its Service Port; no preview was requested.'
    }

    if ($PSBoundParameters.ContainsKey('AppId')) {
        if ([IO.File]::ReadAllText($configPath) -cne $originalConfig) {
            throw 'The build configuration changed during preflight. Retry after the build finishes.'
        }
        if ($config.PSObject.Properties['appid']) { $config.appid = $targetAppId }
        else { $config | Add-Member -NotePropertyName appid -NotePropertyValue $targetAppId }
        [IO.File]::WriteAllText($configPath, ($config | ConvertTo-Json -Depth 100), $utf8)
        Write-Host "Updated only this project's AppID: $configPath"
    }
    # A UUID per attempt ensures an old QR cannot satisfy this run's checks.
    if (Test-Path -LiteralPath $imagePath) { throw 'Unexpected pre-existing image in the new run directory.' }
    $previewStarted = [DateTime]::UtcNow
    $preview = Invoke-DevTools (@('preview', '--project', $project, '--qr-format', 'image', '--qr-output', $imagePath, '--info-output', $infoPath) + $common)
    Assert-CliResult $preview 'Preview'
    if (-not (Test-Path -LiteralPath $imagePath -PathType Leaf)) {
        throw 'CLI returned without a new preview image. No QR code is being reported as successful.'
    }
    Assert-PlainPath $imagePath
    $file = Get-Item -LiteralPath $imagePath
    if ($file.Length -lt 100 -or $file.LastWriteTimeUtc -lt $previewStarted.AddSeconds(-2)) {
        throw 'The preview image is empty, too small, or older than this invocation.'
    }
    $bytes = [IO.File]::ReadAllBytes($imagePath)
    if ([BitConverter]::ToString($bytes[0..7]) -ne '89-50-4E-47-0D-0A-1A-0A') {
        throw 'CLI output is not a PNG image.'
    }
    Add-Type -AssemblyName System.Drawing
    $bitmap = [Drawing.Image]::FromFile($imagePath)
    try {
        if ($bitmap.Width -lt 100 -or $bitmap.Height -lt 100) { throw 'The returned PNG is too small for a preview QR.' }
    } finally { $bitmap.Dispose() }
    if (Test-Path -LiteralPath $infoPath -PathType Leaf) {
        Assert-PlainPath $infoPath
        $infoText = [IO.File]::ReadAllText($infoPath)
        $null = $infoText | ConvertFrom-Json
        if ($infoText -match '"(?:errcode|errorCode)"\s*:\s*(?!0(?:\s*[,}]))-?\d+') {
            throw "Preview info contains a nonzero error code. See $infoPath"
        }
        $status.infoPath = $infoPath
    }
    $status.status = 'SUCCESS'
    $status.imagePath = $imagePath
    $status.finishedAtUtc = [DateTime]::UtcNow.ToString('o')
    Save-Attempt
    Write-Host "REAL_PREVIEW_IMAGE=$imagePath"
    Write-Host "RESULT=$attemptPath"
    Write-Host 'Generated by the official CLI. Phone scanning/permissions still need verification.'
    exit 0
} catch {
    $message = Protect-Output $_.Exception.Message
    $status.status = 'FAILED'
    $status.imagePath = $null
    $status.infoPath = $null
    $status.error = $message
    $status.finishedAtUtc = [DateTime]::UtcNow.ToString('o')
    if ($canWriteStatus) { Save-Attempt }
    [Console]::Error.WriteLine("WeChat preview failed: $message")
    [Console]::Error.WriteLine('No new preview code was confirmed. Previous images are not the result of this attempt.')
    exit 1
}
