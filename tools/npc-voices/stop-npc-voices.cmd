@echo off
rem Stops Ember Deep's AI helper and frees the voice server's model (the voice server stays up for other apps).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-npc-voices.ps1" -Stop
