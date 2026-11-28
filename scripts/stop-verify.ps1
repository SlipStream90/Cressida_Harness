# Stop hook wrapper: runs scripts\verify.ps1 when the agent tries to end its turn.
# Exit 2 blocks the stop and feeds stderr back to Claude, so it must fix the
# failure before handing control back. stop_hook_active guards against a loop:
# if Claude is already continuing because of this hook, let it stop.

$ErrorActionPreference = 'Stop'

$raw = ''
try { $raw = [Console]::In.ReadToEnd() } catch { $raw = '' }

if ($raw -and $raw.Trim().Length -gt 0) {
    try {
        $payload = $raw | ConvertFrom-Json
        if ($payload.stop_hook_active -eq $true) { exit 0 }
    } catch {
        # Unparseable payload: fall through and verify anyway.
    }
}

$verify = Join-Path $PSScriptRoot 'verify.ps1'
if (-not (Test-Path $verify)) { exit 0 }

$out = & powershell -NoProfile -ExecutionPolicy Bypass -File $verify 2>&1
$code = $LASTEXITCODE

if ($code -ne 0) {
    $text = ($out | Out-String)
    [Console]::Error.WriteLine("Verification failed - do not end the turn. Fix the errors below, then re-run scripts\verify.ps1. Do not weaken checks, skip tests, or add type-suppression comments to get green.")
    [Console]::Error.WriteLine($text)
    exit 2
}

exit 0
