# WebGPU / WebLLM diagnostic runner (PowerShell 5.1 compatible)
# powershell -ExecutionPolicy Bypass -File run.ps1 [-Set bisect|first] [-Only a,b] [-Port 8765] [-Chrome path] [-Profile dir] [-TimeoutSec 420]
param(
    [string]$Chrome = '',
    [int]$Port = 8765,
    [string]$Profile = (Join-Path $env:TEMP 'webllm-diag-profile'),
    [string]$Set = 'bisect',
    [string[]]$Only = @(),
    [int]$TimeoutSec = 420
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$resultsPath = Join-Path $here 'results.jsonl'
$utf8 = New-Object System.Text.UTF8Encoding $false

# ---- config table (add rows here) ----
$M05h = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC'
$M05f = 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC'
$MCh  = 'Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC'
$MCf  = 'Qwen2.5-Coder-1.5B-Instruct-q4f32_1-MLC'
$B = 'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/web-llm-models'
$MQ3  = 'Qwen3-1.7B-q4f16_1-MLC'
function New-Cfg($name, $wl, $model, $flags, $extra, $lib, $json) {
    [PSCustomObject]@{ Name = $name; WL = $wl; Model = $model; Flags = @($flags | Where-Object { $_ }); Extra = $extra; Lib = $lib; Json = [bool]$json }
}
# Set 'first': the original first-run table (default is now 'bisect')
$configsFirst = @(
    (New-Cfg 'wgsl-default'            '0.2.89' '-'    @()                                                                        'wgslOnly=1'),
    (New-Cfg 'a-089-05b-f16'           '0.2.89' $M05h  @()                                                                        ''),
    (New-Cfg 'b-089-05b-f32'           '0.2.89' $M05f  @()                                                                        ''),
    (New-Cfg 'c-080-05b-f16'           '0.2.80' $M05h  @()                                                                        ''),
    (New-Cfg 'd-080-05b-f32'           '0.2.80' $M05f  @()                                                                        ''),
    (New-Cfg 'e-089-05b-f32-fxc'       '0.2.89' $M05f  @('--disable-dawn-features=use_dxc')                                       ''),
    (New-Cfg 'f-089-05b-f16-norobust'  '0.2.89' $M05h  @('--enable-dawn-features=disable_robustness', '--enable-unsafe-webgpu')   ''),
    (New-Cfg 'g-089-05b-f32-d3d11'     '0.2.89' $M05f  @('--use-webgpu-adapter=d3d11')                                            ''),
    (New-Cfg 'h-089-05b-f32-vulkan'    '0.2.89' $M05f  @('--use-webgpu-adapter=vulkan', '--enable-features=Vulkan')               ''),
    (New-Cfg 'i-089-05b-f16-nosubgroups' '0.2.89' $M05h @('--disable-dawn-features=allow_unsafe_apis')                            'nosub=1'),
    (New-Cfg 'j-089-coder15-f16'       '0.2.89' $MCh   @()                                                                        ''),
    (New-Cfg 'k-089-coder15-f32'       '0.2.89' $MCf   @()                                                                        '')
)
# Set 'bisect': web-llm version bisect + runtime vs model-lib (.wasm) separation, all with the JSON grammar test
$configsBisect = @(
    (New-Cfg 'v082'               '0.2.82' $M05h @() '' '' $true),
    (New-Cfg 'v084'               '0.2.84' $M05h @() '' '' $true),
    (New-Cfg 'v085'               '0.2.85' $M05h @() '' '' $true),
    (New-Cfg 'v086'               '0.2.86' $M05h @() '' '' $true),
    (New-Cfg 'v087'               '0.2.87' $M05h @() '' '' $true),
    (New-Cfg 'v088'               '0.2.88' $M05h @() '' '' $true),
    (New-Cfg 'x089-lib080'        '0.2.89' $M05h @() '' "$B/v0_2_80/Qwen2-0.5B-Instruct-q4f16_1-ctx4k_cs1k-webgpu.wasm" $true),
    (New-Cfg 'x082-lib087'        '0.2.82' $M05h @() '' "$B/v0_2_87/base/Qwen2-0.5B-Instruct-q4f16_1_cs1k-webgpu.wasm" $true),
    (New-Cfg 'x089-lib084'        '0.2.89' $M05h @() '' "$B/v0_2_84/base/Qwen2-0.5B-Instruct-q4f16_1_cs1k-webgpu.wasm" $true),
    (New-Cfg 'x089-lib086'        '0.2.89' $M05h @() '' "$B/v0_2_86/base/Qwen2-0.5B-Instruct-q4f16_1_cs1k-webgpu.wasm" $true),
    (New-Cfg 'v080-coder'         '0.2.80' $MCh  @() '' '' $true),
    (New-Cfg 'v080-qwen3'         '0.2.80' $MQ3  @() '' '' $true),
    (New-Cfg 'v089-norobust-json' '0.2.89' $M05h @('--enable-dawn-features=disable_robustness', '--enable-unsafe-webgpu') '' '' $true)
)
if ($Set -eq 'first') { $configs = $configsFirst }
elseif ($Set -eq 'bisect') { $configs = $configsBisect }
else { throw "Unknown -Set '$Set' (use bisect or first)." }
$onlyList = @()
foreach ($o in $Only) { $onlyList += ($o -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ }) }
if ($onlyList.Count -gt 0) {
    $unknown = $onlyList | Where-Object { $configs.Name -notcontains $_ }
    if ($unknown) { Write-Warning ('Unknown config name(s): ' + ($unknown -join ', ') + '. Known: ' + ($configs.Name -join ', ')) }
    $configs = @($configs | Where-Object { $onlyList -contains $_.Name })
}
if ($configs.Count -eq 0) { throw 'No configs selected.' }

# ---- find Chrome ----
if (-not $Chrome) {
    $cands = @()
    if ($env:ProgramFiles)          { $cands += (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe') }
    if (${env:ProgramFiles(x86)})   { $cands += (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe') }
    if ($env:LOCALAPPDATA)          { $cands += (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe') }
    foreach ($c in $cands) { if (Test-Path -LiteralPath $c) { $Chrome = $c; break } }
}
if (-not $Chrome -or -not (Test-Path -LiteralPath $Chrome)) { throw 'chrome.exe not found; pass -Chrome <path>.' }
if ($env:LOCALAPPDATA -and ($Profile.TrimEnd('\') -ieq (Join-Path $env:LOCALAPPDATA 'Google\Chrome\User Data'))) { throw 'Refusing to use your normal Chrome profile as -Profile.' }
New-Item -ItemType Directory -Force -Path $Profile | Out-Null
Write-Host "Chrome:  $Chrome"
Write-Host "Profile: $Profile"
Write-Host "Results: $resultsPath"

# ---- helpers ----
function Test-Port($p) {
    $c = New-Object System.Net.Sockets.TcpClient
    try { $iar = $c.BeginConnect('127.0.0.1', $p, $null, $null); $ok = $iar.AsyncWaitHandle.WaitOne(500); if ($ok -and $c.Connected) { return $true } else { return $false } }
    catch { return $false } finally { $c.Close() }
}
function Get-ProfileProcs {
    # only chrome.exe whose command line mentions OUR profile path
    $all = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -ErrorAction SilentlyContinue
    @($all | Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($Profile, [StringComparison]::OrdinalIgnoreCase) -ge 0 })
}
function Stop-DiagChrome {
    for ($i = 0; $i -lt 8; $i++) {
        $procs = Get-ProfileProcs
        if ($procs.Count -eq 0) { return }
        foreach ($p in $procs) { try { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue } catch { } }
        Start-Sleep -Milliseconds 700
    }
}
function Read-ResultLines {
    if (-not (Test-Path -LiteralPath $resultsPath)) { return ,@() }
    try {
        $fs = New-Object System.IO.FileStream($resultsPath, 'Open', 'Read', 'ReadWrite')
        $sr = New-Object System.IO.StreamReader($fs, [System.Text.Encoding]::UTF8)
        $txt = $sr.ReadToEnd(); $sr.Close(); $fs.Close()
        return ,@($txt -split "`n" | Where-Object { $_.Trim() })
    } catch { return ,@() }
}
function Get-Short($s, $n) { if ($null -eq $s) { return '' }; $s = [string]$s; $s = $s -replace '[\r\n]+', ' '; if ($s.Length -gt $n) { return $s.Substring(0, $n) + '...' } else { return $s } }

# ---- server ----
$serverProc = $null
if (Test-Port $Port) {
    Write-Host "Port $Port already listening; using the existing server (it must serve this folder)."
} else {
    $py = Get-Command python -ErrorAction SilentlyContinue
    $pyArgs = ''
    if (-not $py) { $py = Get-Command py -ErrorAction SilentlyContinue; $pyArgs = '-3 ' }
    if (-not $py) { throw 'python not found on PATH.' }
    $log = Join-Path $env:TEMP 'webllm-diag-server.log'
    $serverProc = Start-Process -FilePath $py.Source -ArgumentList ($pyArgs + '"' + (Join-Path $here 'server.py') + '" ' + $Port) -WorkingDirectory $here -WindowStyle Hidden -PassThru -RedirectStandardOutput $log -RedirectStandardError ($log + '.err')
    for ($i = 0; $i -lt 30 -and -not (Test-Port $Port); $i++) { Start-Sleep -Milliseconds 300 }
    if (-not (Test-Port $Port)) { throw "server.py did not start; see $log.err" }
    Write-Host "Started server.py (pid $($serverProc.Id)), log: $log"
}

$rows = @()
try {
    foreach ($cfg in $configs) {
        Write-Host ''
        Write-Host ("=== {0}  wl={1} model={2} flags={3}" -f $cfg.Name, $cfg.WL, $cfg.Model, ($cfg.Flags -join ' '))
        Stop-DiagChrome
        $baseline = @(Read-ResultLines).Count
        $q = 'label=' + [uri]::EscapeDataString($cfg.Name) + '&wl=' + [uri]::EscapeDataString($cfg.WL)
        if ($cfg.Model -and $cfg.Model -ne '-') { $q += '&model=' + [uri]::EscapeDataString($cfg.Model) }
        if ($cfg.Extra) { $q += '&' + $cfg.Extra }
        if ($cfg.Lib) { $q += '&lib=' + [uri]::EscapeDataString($cfg.Lib) }
        if ($cfg.Json) { $q += '&json=1' }
        $url = "http://127.0.0.1:$Port/diag.html?$q"
        $argLine = '--user-data-dir="' + $Profile + '" --no-first-run --no-default-browser-check --new-window --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows'
        foreach ($f in $cfg.Flags) { $argLine += ' ' + $f }
        $argLine += ' "' + $url + '"'
        $launched = Start-Process -FilePath $Chrome -ArgumentList $argLine -PassThru
        $deadline = (Get-Date).AddSeconds($TimeoutSec)
        $res = $null
        while ((Get-Date) -lt $deadline) {
            Start-Sleep -Seconds 2
            $lines = @(Read-ResultLines)
            if ($lines.Count -gt $baseline) {
                for ($i = $baseline; $i -lt $lines.Count; $i++) {
                    try { $o = $lines[$i] | ConvertFrom-Json } catch { continue }
                    if ($o.label -eq $cfg.Name -and -not $o.partial) { $res = $o; break }
                }
                if ($res) { break }
            }
        }
        if (-not $res) {
            Write-Host "TIMEOUT after $TimeoutSec s" -ForegroundColor Yellow
            $t = [ordered]@{ label = $cfg.Name; wl = $cfg.WL; model = $cfg.Model; flags = ($cfg.Flags -join ' '); timeout = $true; finishedAt = (Get-Date).ToString('o'); summary = @{ adapter = ''; probe = 'TIMEOUT'; ok = $false; failedWgsl = @() } }
            [System.IO.File]::AppendAllText($resultsPath, (($t | ConvertTo-Json -Compress -Depth 5) + "`n"), $utf8)
            # recover adapter/WGSL info from the partial line if the page got that far
            foreach ($ln in (@(Read-ResultLines) | Select-Object -Skip $baseline)) { try { $o = $ln | ConvertFrom-Json; if ($o.label -eq $cfg.Name -and $o.summary) { $res = $o; break } } catch { } }
            $rows += [PSCustomObject]@{ Label = $cfg.Name; Flags = ($cfg.Flags -join ' '); WL = $cfg.WL; Model = $cfg.Model; Adapter = $(if ($res) { Get-Short $res.summary.adapter 40 } else { '' }); Probe = 'TIMEOUT'; Ok = 'False'; Json = '-'; FailedWGSL = $(if ($res -and $res.summary.failedWgsl) { Get-Short ($res.summary.failedWgsl -join '; ') 60 } else { '?' }) }
        } else {
            $s = $res.summary
            $rows += [PSCustomObject]@{ Label = $cfg.Name; Flags = ($cfg.Flags -join ' '); WL = $cfg.WL; Model = $cfg.Model; Adapter = (Get-Short $s.adapter 40); Probe = (Get-Short $s.probe 40); Ok = [string]$s.ok; Json = $(if ($null -ne $s.jsonOk) { [string]$s.jsonOk } else { '-' }); FailedWGSL = $(if ($s.failedWgsl) { Get-Short (@($s.failedWgsl) -join '; ') 60 } else { 'none' }) }
            Write-Host ("done: probe='{0}' ok={1} jsonOk={2}" -f (Get-Short $s.probe 60), $s.ok, $s.jsonOk)
        }
        Stop-DiagChrome
        Start-Sleep -Seconds 3
    }
} finally {
    Stop-DiagChrome
    if ($serverProc -and -not $serverProc.HasExited) { try { Stop-Process -Id $serverProc.Id -Force } catch { } ; Write-Host 'Stopped server.py' }
}
Write-Host ''
$rows | Format-Table -AutoSize -Wrap | Out-String -Width 250 | Write-Host
Write-Host "Full data: $resultsPath"
