# Starts everything Ember Deep's live NPC voices and AI dialogue need on this PC, in one go, for the AI Hub card
# "Ember Deep NPC voices" (or run it by hand: start-npc-voices.cmd). Safe to run again: whatever is already up and
# current is left alone.
#
#   1. Pulls the latest Ember Deep code into this clone (fast-forward only; a clone with local changes is left alone).
#      AI-Router is kept up to date by its own job queue, so this script never pulls it.
#   2. Makes sure Ollama answers, starting it if not, and pulls qwen3:8b if none of the helper's chat models is there,
#      and qwen2.5-coder:1.5b (the Fabricator's planner, about 1 GB) if it isn't there.
#   3. Starts AI-Router's voice server (Qwen3-TTS, port 7798), or restarts it when its code is newer than the
#      running copy (the queue's updates don't restart it).
#   4. Starts the AI helper (tools/mimic_brain.py, port 7794) the same way.
#   5. Designs any character voice (doorsim.<speaker>, from tools/voice/voices.json) the voice server doesn't have yet.
#
# -Stop stops the AI helper and asks the voice server to free its model (the server itself stays up, other apps use it).
# Settings: AI_ROUTER_DIR (default %USERPROFILE%\AI-Hub\ai-router). Log: npc-voices.log in this repo's folder.
param([switch]$Stop)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$log = Join-Path $repo 'npc-voices.log'
$router = if ($env:AI_ROUTER_DIR) { $env:AI_ROUTER_DIR } else { Join-Path $env:USERPROFILE 'AI-Hub\ai-router' }
$voiceUrl = 'http://127.0.0.1:7798'
$helperUrl = 'http://127.0.0.1:7794/emberdeep'
$ollamaUrl = 'http://127.0.0.1:11434'
$chatModels = @('gpt-oss:20b', 'qwen3:8b', 'qwen3:4b-instruct-2507')
$planModel = 'qwen2.5-coder:1.5b'   # the Fabricator's planner when the browser's own model can't plan (MIMIC_FABRICATION_MODEL)

function Say($m) { $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $m"; Write-Host $line; Add-Content -Path $log -Value $line }
function Answers($url) {
  try { $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3; return $r.StatusCode -lt 300 } catch { return $false }
}
function WaitFor($url, $seconds) {
  for ($i = 0; $i -lt $seconds; $i++) { if (Answers $url) { return $true }; Start-Sleep -Seconds 1 }
  return $false
}
function ProcsFor($script) {
  @(Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe' OR Name='uv.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine -like "*$script*" })
}
function StopProcs($procs) { foreach ($p in $procs) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue } }
# true when the file changed after the oldest running copy started
function Stale($procs, $file) {
  if (-not $procs.Count -or -not (Test-Path $file)) { return $false }
  $started = ($procs | ForEach-Object { $_.CreationDate } | Sort-Object | Select-Object -First 1)
  return (Get-Item $file).LastWriteTime -gt $started
}

if ($Stop) {
  StopProcs (ProcsFor 'mimic_brain.py'); Say 'AI helper stopped.'
  try { Invoke-RestMethod -Method Post -Uri "$voiceUrl/unload" -TimeoutSec 20 | Out-Null; Say 'Voice server freed its model.' } catch { }
  exit 0
}

Say '--- Starting Ember Deep NPC voices ---'

# 1. Ember Deep's latest code
if (Get-Command git -ErrorAction SilentlyContinue) {
  if (git -C $repo status --porcelain --untracked-files=no) { Say 'Ember Deep has local changes, so I did not pull it. Pull it by hand.' }
  else { $out = git -C $repo pull --ff-only 2>&1; Say "Ember Deep: $(($out | Select-Object -Last 1))" }
} else { Say 'git is not installed, so Ember Deep was not updated.' }

# 2. Ollama and a chat model
if (-not (Answers "$ollamaUrl/api/tags")) {
  $starter = Join-Path $env:USERPROFILE 'AI-Hub\start-ollama-server.cmd'
  if (Test-Path $starter) { Start-Process -FilePath $starter -WindowStyle Hidden }
  elseif (Get-Command ollama -ErrorAction SilentlyContinue) { Start-Process -FilePath 'ollama' -ArgumentList 'serve' -WindowStyle Hidden }
  if (WaitFor "$ollamaUrl/api/tags" 30) { Say 'Ollama started.' } else { Say 'Ollama is not answering. The AI dialogue needs it: start Ollama, then press the card again.' }
}
try {
  $have = @((Invoke-RestMethod -Uri "$ollamaUrl/api/tags" -TimeoutSec 5).models | ForEach-Object { $_.name })
  $usable = @($chatModels | Where-Object { $have -contains $_ })
  if ($usable.Count) { Say "Chat models: $($usable -join ', ')" }
  else { Say 'No chat model yet; downloading qwen3:8b (about 5 GB, once).'; & ollama pull qwen3:8b 2>&1 | Select-Object -Last 1 | ForEach-Object { Say "ollama: $_" } }
  if (-not ($have -contains $planModel)) { Say "Downloading $planModel for the Fabricator (about 1 GB, once)."; & ollama pull $planModel 2>&1 | Select-Object -Last 1 | ForEach-Object { Say "ollama: $_" } }
} catch { }

# 3. The voice server
$vsDir = Join-Path $router 'voice-server'
$vsFile = Join-Path $vsDir 'voice_server.py'
$vs = ProcsFor 'voice_server.py'
if (Stale $vs $vsFile) { Say 'Voice server code is newer than the running copy; restarting it.'; StopProcs $vs; Start-Sleep -Seconds 2; $vs = @() }
if (-not $vs.Count) {
  $start = Join-Path $vsDir 'start-voice-server.cmd'
  if (Test-Path $start) { Start-Process -FilePath $start -WorkingDirectory $vsDir -WindowStyle Hidden }
  else { Say "Can't find $start. Set AI_ROUTER_DIR to your AI-Router folder." }
}
if (WaitFor "$voiceUrl/health" 30) { Say 'Voice server is up.' } else { Say "Voice server isn't answering. Its own log is logs\voice-server.log in the AI-Router folder." }

# 4. The AI helper
$hp = ProcsFor 'mimic_brain.py'
if (Stale $hp (Join-Path $repo 'tools\mimic_brain.py')) { Say 'AI helper code is newer than the running copy; restarting it.'; StopProcs $hp; Start-Sleep -Seconds 1; $hp = @() }
if (-not $hp.Count) {
  if (Get-Command uv -ErrorAction SilentlyContinue) {
    Start-Process -FilePath 'uv' -ArgumentList 'run', '--with', 'faster-whisper', '--with', 'av==18.0.0', 'python', 'tools/mimic_brain.py' `
      -WorkingDirectory $repo -WindowStyle Hidden -RedirectStandardOutput (Join-Path $repo 'mimic-brain.log') -RedirectStandardError (Join-Path $repo 'mimic-brain.err.log')
  } else { Say 'uv is not installed, so the AI helper could not start. Install it with: winget install astral-sh.uv' }
}
# the first start downloads Python packages and the Whisper model, so it can take a few minutes
if (WaitFor "$helperUrl/health" 300) { Say 'AI helper is up.' } else { Say 'AI helper is not answering yet. See mimic-brain.err.log in the Ember Deep folder.' }

# 5. Character voices
if (Answers "$voiceUrl/health") {
  try {
    $made = @((Invoke-RestMethod -Uri "$voiceUrl/voices" -TimeoutSec 10) | ForEach-Object { $_.id })
    $want = (Get-Content (Join-Path $repo 'tools\voice\voices.json') -Raw | ConvertFrom-Json).voices
    $missing = @($want.PSObject.Properties | Where-Object { $made -notcontains "doorsim.$($_.Name)" })
    if ($missing.Count) { Say "Designing $($missing.Count) character voices (a minute or so each, once)." }
    foreach ($p in $missing) {
      $body = @{ id = "doorsim.$($p.Name)"; description = $p.Value } | ConvertTo-Json
      try { Invoke-RestMethod -Method Post -Uri "$voiceUrl/voices/design" -ContentType 'application/json' -Body $body -TimeoutSec 600 | Out-Null; Say "Made doorsim.$($p.Name)" }
      catch { Say "Could not make doorsim.$($p.Name): $($_.Exception.Message)" }
    }
  } catch { Say "Could not check the character voices: $($_.Exception.Message)" }
}

Say 'Ready. In the game, open Settings and tick Live NPC voices.'
