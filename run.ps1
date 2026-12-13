param(
    [int]$Port = 3000
)

$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
Set-Location $projectRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js is required. Install Node.js 20.9 or newer and run this script again.'
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw 'npm is required. Install npm and run this script again.'
}

if (-not (Test-Path (Join-Path $projectRoot 'node_modules'))) {
    Write-Host 'Installing npm dependencies...'
    & npm.cmd ci
    if ($LASTEXITCODE -ne 0) { throw 'npm dependency installation failed.' }
}

if (-not (Get-Command go -ErrorAction SilentlyContinue)) {
    throw 'Go 1.26 or newer is required on PATH for this project.'
}
Write-Host 'Preparing Go dependencies...'
& go mod download
if ($LASTEXITCODE -ne 0) { throw 'Go dependency download failed.' }

$env:APP_ENV = 'development'
$env:UPTIMEHQ_DB_PATH = Join-Path $projectRoot 'uptimehq.db'
$env:PORT = "$Port"
$env:UPTIMEHQ_INTERNAL_ORIGIN = "http://127.0.0.1:$Port"

# Reuse the project's ignored local environment settings when available.
$envFile = Join-Path $projectRoot '.env.local'
if (Test-Path $envFile) {
    foreach ($line in Get-Content $envFile) {
        if ($line -match '^\s*([^#=\s]+)\s*=\s*(.*?)\s*$') {
            $name = $Matches[1]
            $value = $Matches[2].Trim('"', "'")
            if ($name -notin @('APP_ENV', 'UPTIMEHQ_DB_PATH', 'PORT', 'UPTIMEHQ_INTERNAL_ORIGIN')) {
                [Environment]::SetEnvironmentVariable($name, $value, 'Process')
            }
        }
    }
}

if (-not $env:UPTIMEHQ_TICK_SECRET) {
    $secretBytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($secretBytes) } finally { $rng.Dispose() }
    $env:UPTIMEHQ_TICK_SECRET = [Convert]::ToHexString($secretBytes)
}

$bash = Get-Command bash -ErrorAction SilentlyContinue
if (-not $bash -and (Test-Path 'C:\Program Files\Git\bin\bash.exe')) {
    $bashPath = 'C:\Program Files\Git\bin\bash.exe'
} elseif ($bash) {
    $bashPath = $bash.Source
} else {
    $bashPath = $null
    Write-Warning 'Git Bash was not found. The web app will run, but automatic monitor checks will not.'
}

$tickProcess = $null
if ($bashPath) {
    $env:UPTIMEHQ_ORIGIN = "http://127.0.0.1:$Port"
    # Windows bash.exe (often a WSL shim) does not accept Git Bash's path conversion.
    # Invoke Bash explicitly through Git for Windows, with the project path converted.
    if ($bashPath -like '*\Windows\System32\bash.exe') {
        $gitBash = 'C:\Program Files\Git\bin\bash.exe'
        if (Test-Path $gitBash) { $bashPath = $gitBash }
    }
    $relativeTickScript = (& git -C $projectRoot rev-parse --show-prefix 2>$null)
    if ($LASTEXITCODE -eq 0 -and $relativeTickScript) {
        $bashTickScript = "/$(($projectRoot -replace '\\', '/') -replace '^([A-Za-z]):', { '/' + $_.Groups[1].Value.ToLower() })/scripts/tick.sh"
    } else {
        $bashTickScript = (& $bashPath -lc "cygpath -u '$projectRoot'" 2>$null).Trim() + '/scripts/tick.sh'
    }
    $tickProcess = Start-Process -FilePath $bashPath -ArgumentList @($bashTickScript) -WorkingDirectory $projectRoot -PassThru -NoNewWindow
}

Write-Host "Starting UptimeHQ at http://127.0.0.1:$Port"
Write-Host 'Press Ctrl+C to stop.'
try {
    & npm.cmd run dev -- --port $Port
    if ($LASTEXITCODE -ne 0) { throw 'Next.js exited with an error.' }
} finally {
    if ($tickProcess -and -not $tickProcess.HasExited) {
        Stop-Process -Id $tickProcess.Id -Force
    }
}
