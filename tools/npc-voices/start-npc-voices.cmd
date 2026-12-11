@echo off
rem Starts Ember Deep's live NPC voices and AI dialogue on this PC (see start-npc-voices.ps1). For the AI Hub card.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-npc-voices.ps1" %*
