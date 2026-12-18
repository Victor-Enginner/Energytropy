#Requires -Version 5.1
<#
.SYNOPSIS
  Set up Energytropy on Windows from a fresh clone.

.DESCRIPTION
  Checks Node.js (>= 22), installs dependencies, validates types, runs tests, builds,
  and prints a short doctor report. Does not write secrets and does not require admin.

.PARAMETER Link
  Run `npm link` to expose the `energy` command on PATH.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 -Link
#>
[CmdletBinding()]
param(
  [switch]$Link
)

$ErrorActionPreference = "Stop"

function Step($message) {
  Write-Host ""
  Write-Host "==> $message" -ForegroundColor Cyan
}

function Fail($message) {
  Write-Host "error: $message" -ForegroundColor Red
  exit 1
}

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Step "Checking Node.js"
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Fail "Node.js is not installed. Install Node 22 or newer from https://nodejs.org/"
}
$nodeVersion = (& node --version).Trim()
$major = [int]($nodeVersion.TrimStart("v").Split(".")[0])
if ($major -lt 22) {
  Fail "Node.js 22+ is required; found $nodeVersion."
}
Write-Host "node $nodeVersion"

Step "Installing dependencies"
& npm install
if ($LASTEXITCODE -ne 0) { Fail "npm install failed." }

Step "Typecheck"
& npm run typecheck
if ($LASTEXITCODE -ne 0) { Fail "typecheck failed." }

Step "Tests"
& npm test
if ($LASTEXITCODE -ne 0) { Fail "tests failed." }

Step "Build"
& npm run build
if ($LASTEXITCODE -ne 0) { Fail "build failed." }

if ($Link) {
  Step "Linking the energy command (npm link)"
  & npm link
  if ($LASTEXITCODE -ne 0) {
    Write-Host "warn: npm link failed. Use 'npm run dev -- <command>' instead." -ForegroundColor Yellow
  }
}

Step "Doctor"
& node bin/energy.mjs doctor
Write-Host ""

Step "Next steps"
Write-Host "  1. npm install -g omniroute && omniroute"
Write-Host "  2. In the OmniRoute dashboard, connect 3+ free providers, hide paid models, create an endpoint key."
Write-Host "  3. node bin/energy.mjs init --target all"
Write-Host '  4. $env:OMNIROUTE_API_KEY="..." (do not commit it)'
Write-Host "  5. node bin/energy.mjs doctor --gateway http://127.0.0.1:20128/v1 --network"
Write-Host "  6. node bin/energy.mjs bench --model auto/coding:free"
Write-Host ""
Write-Host "Docs: README.md (English) / README.pt-BR.md (Portugues)"
