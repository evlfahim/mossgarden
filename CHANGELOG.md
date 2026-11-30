# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-11-30

First playable release.

### Added
- Visible plant growth stages (sprout / leaf / bloom / fruit) with animated canvas rendering
- Idle tick economy with offline progress (capped at 8h) and ×1/×2/×3 speed controls
- Survival pressure: pest waves, drought and blight events with a vitality meter (loss and recovery)
- Upgrades (growth, income, vitality), garden expansion (unlockable plots), selling plants with confirmation, and prestige reset with permanent income boost
- Local save/load via localStorage with timestamped snapshots and auto-save every 5s / on tab close
- Touch and mouse support, optional SFX behind an interface
- Headless, framework-free core engine (`src/engine/`) with a plugin-friendly API (`createGame`, `tick`, `snapshot`/`restore`, save/load)
- Vitest suite covering engine, controls, renderer, save, SFX and full-session integration
