# Cressida Harness verification gate.
# Runs every check that exists yet and skips the rest, so it stays usable
# before the monorepo is scaffolded. Exit 0 = all present checks passed.
# Called directly by you, and by the Stop hook via scripts\stop-verify.ps1.

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$failures = @()
$ran = @()
$skipped = @()

function Test-Exe($name) {
    $c = Get-Command $name -ErrorAction SilentlyContinue
    return ($null -ne $c)
}

function Invoke-Check($label, $exe, $exeArgs, $workDir, $okCodes = @(0)) {
    Push-Location $workDir
    try {
        Write-Host "--- $label" -ForegroundColor Cyan
        & $exe @exeArgs
        if ($okCodes -notcontains $LASTEXITCODE) {
            $script:failures += "$label (exit $LASTEXITCODE)"
        } else {
            $script:ran += $label
        }
    } finally {
        Pop-Location
    }
}

# ---------- TypeScript / pnpm ----------
$pkgPath = Join-Path $root 'package.json'
if (Test-Path $pkgPath) {
    if (Test-Exe 'pnpm') {
        $pkg = Get-Content $pkgPath -Raw | ConvertFrom-Json
        $scriptNames = @()
        if ($null -ne $pkg.scripts) {
            $scriptNames = $pkg.scripts.PSObject.Properties.Name
        }
        foreach ($s in @('typecheck', 'lint', 'test', 'contracts:check', 'quality')) {
            if ($scriptNames -contains $s) {
                Invoke-Check "pnpm $s" 'pnpm' @('run', $s) $root
            } else {
                $skipped += "pnpm $s (no such script)"
            }
        }
    } else {
        $failures += 'pnpm is not on PATH but package.json exists'
    }
} else {
    $skipped += 'TypeScript checks (no package.json yet)'
}

# ---------- Python sidecars ----------
$pyRoot = $null
if (Test-Path (Join-Path $root 'python\pyproject.toml')) { $pyRoot = Join-Path $root 'python' }
elseif (Test-Path (Join-Path $root 'pyproject.toml')) { $pyRoot = $root }

if ($null -ne $pyRoot) {
    if (Test-Exe 'uv') {
        Invoke-Check 'ruff'   'uv' @('run', 'ruff', 'check', '.') $pyRoot
        Invoke-Check 'mypy'   'uv' @('run', 'mypy', '.')          $pyRoot
        # Exit 5 is "collected nothing", which used to be tolerated and is now a
        # failure: every PLAN item ships with tests (CLAUDE.md).
        Invoke-Check 'pytest' 'uv' @('run', 'pytest', '-q')       $pyRoot
        # Average cyclomatic complexity rank A (<=5) per ARCHITECTURE.md §17.
        Invoke-Check 'xenon' 'uv' @(
            'run', 'xenon', '--max-average', 'A', '--max-modules', 'A', '--max-absolute', 'B',
            'harness_py', 'voiced', 'routerd', 'hwreport'
        ) $pyRoot
        Invoke-Check 'import-linter' 'uv' @('run', 'lint-imports') $pyRoot
    } else {
        $failures += 'uv is not on PATH but a Python pyproject.toml exists'
    }
} else {
    $skipped += 'Python checks (no pyproject.toml yet)'
}

# ---------- Report ----------
Write-Host ''
if ($ran.Count -gt 0)     { Write-Host ("passed:  " + ($ran -join ', '))     -ForegroundColor Green }
if ($skipped.Count -gt 0) { Write-Host ("skipped: " + ($skipped -join ', ')) -ForegroundColor DarkGray }

if ($failures.Count -gt 0) {
    Write-Host ("FAILED:  " + ($failures -join '; ')) -ForegroundColor Red
    exit 1
}

Write-Host 'verify: OK' -ForegroundColor Green
exit 0
