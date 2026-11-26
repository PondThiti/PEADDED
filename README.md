<div align="center">

<img src="build/icon.png" alt="PEADDED Logo" width="96" height="96" />

# PEADDED

**All-in-one desktop studio for creating, editing, validating, and managing `NomeDesu_UI` Minecraft Bedrock Resource Packs on Windows.**

[![Version](https://img.shields.io/badge/version-0.3.8-6366f1?style=flat-square)](https://github.com/PondThiti/PEADDED/releases/tag/0.3.8)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0ea5e9?style=flat-square)](https://github.com/PondThiti/PEADDED/releases/latest)
[![Electron](https://img.shields.io/badge/Electron-React%2019%20%2B%20TypeScript-3b82f6?style=flat-square)](#tech-stack)
[![AI-Generated](https://img.shields.io/badge/AI--Generated-~95%25-8b5cf6?style=flat-square)](#origin--ai-transparency)
[![Origin](https://img.shields.io/badge/Made%20in-Thailand%20🇹🇭-ef4444?style=flat-square)](#origin--ai-transparency)
[![License](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)](package.json)

[Download Latest (v0.3.8)](https://github.com/PondThiti/PEADDED/releases/latest) · [What's New in 0.3.8](#whats-new-in-038) · [Key Features](#key-features) · [Build from Source](#development--building-from-source)

</div>

---

## Origin & AI Transparency

- **Origin:** Made in **Thailand** 🇹🇭
- **AI-Generated Code:** **~95% AI-generated** — the TypeScript, React, Electron, CSS, and build tooling in this repository were primarily written with AI assistance, while product vision, feature design, UI/UX feedback, testing, and release direction (~5%) are led by a human creator in Thailand.

---

## Download & Installation

1. Go to **[Releases](https://github.com/PondThiti/PEADDED/releases/latest)** and download **`PEADDED.Setup.0.3.8.exe`** (Windows x64).
2. Run the installer, choose your install directory, and finish setup (creates Desktop and Start Menu shortcuts automatically).
3. Supports installing `.mcpack` files directly into your Minecraft Bedrock `resource_packs` folder.

---

## Key Features

### 1. Dashboard
- Animated `NomeDesu_UI` hero banner with live project statistics.
- Clean, wide **Quick Launch** mode shortcuts (icon + name only) and full-width **Recent Activity** feed.

### 2. GUI Creator (`NomeDesu_UI Studio`)
- **Edit all 10 Minecraft Bedrock UI screens**: `start_screen`, `play_screen`, `settings_screen`, `hud_screen`, `pause_screen`, `inventory_screen`, `chest_screen`, `chat_screen`, `death_screen`, and `progress_screen`.
- **Drag and resize widgets with your mouse**, choose from **3 custom 9-slice button styles** (`Dark Glass`, `Solid Bevel`, `Minimal Bar`), customize labels, colors, icons, and configure real Bedrock destination actions for every button.
- **Animated backgrounds & overlays**: pick built-in anime presets or upload images, GIFs, or videos (`.mp4` / `.mov` / `.webm`) with automatic frame speed & frame count synchronization (up to **120 frames**), plus **Green Screen (`#00FF00`)** chroma-key animation support (up to **60 frames**).
- Custom pack icon (`pack_icon.png`) support and export to `.mcpack`, folder, or direct install into Minecraft Bedrock.

### 3. Project Music Editor
- Prompts whether to replace or keep existing project music before editing.
- Supports `.mp3`, `.ogg`, and `.wav` with waveform preview, Play/Pause, trim range, loop toggle, volume control, and `.ogg` conversion for Resource Packs.

### 4. MCPE Music Studio
- Replace any Minecraft Bedrock in-game soundtrack across all categories: **Menu, Overworld, Biomes, Creative, Underwater, Nether, The End, and Music Discs**.
- Custom pack cover icon plus per-track **Reset**, global **Reset All**, and **Undo** protection.

### 5. Error Checker
- Scans `manifest.json`, `ui/_ui_defs.json`, `nomedesu_config/config.json`, audio files, and texture/image paths.
- Provides numbered 1-2-3 fix instructions and a **`Fix [count] all`** button that auto-fixes supported rules immediately and sends remaining code errors to the AI Agent with **Undo** support.

### 6. Assets / Projects
- Manage **GUI projects**, **MCPE Music Studio projects**, and **installed Minecraft Bedrock packs** from one place.
- Change pack icons, open folders, launch error scans, and delete items with a confirmation dialog letting you choose between **Move to Recycle Bin** or **Permanent Delete**.

### 7. AI Agent
- Switch seamlessly between two providers:
  - **API (OpenAI-compatible)**: works with Google Gemini, OpenAI, OpenRouter, Ollama, or any custom endpoint, stores API keys encrypted locally, allows **free-form custom model name input**, and supports configurable reasoning effort.
  - **Local Antigravity (`agy.exe`)**: automatically discovers available models and supported effort levels.
- **Confirmation-first file editing**: whenever the AI proposes pack edits, PEADDED displays a file checklist and before/after diff for approval before writing to disk, complete with one-click **Undo**.

### 8. Settings & Help Center
- Instant **Thai ↔ English (`TH / EN`)** UI language toggle and **Dark / Light** theme switch.
- Auto-detect or manually pick your Minecraft Bedrock `resource_packs` folder and manage local user profiles.

---

## What's New in 0.3.8

- **True Custom 9-Slice Bedrock Buttons & 3 Button Styles**: rebuilt `nomedesu_ui/nomedesu_common/nomedesu_button.json` directly on top of `common.button` with full `default`, `hover`, `pressed`, and `locked` states, click sounds (`random.click`), 18 crisp 16×16 icons, and procedurally generated 9-slice `.png` + `.json` textures matching your accent color and per-widget custom colors across **3 styles** (`Dark Glass + Accent Border`, `Solid Bevel`, and `Minimal Bar`) synchronized with Live Preview.
- **Working In-Game Layouts, Fonts & Button Targets**: replaced unregistered custom fonts with native Bedrock fonts (`smooth`, `default`, `MinecraftTen`) plus `"backup_font_type": "default"` for full English & Thai support, removed conflicting `offset` animations and stacked `"fill"` heights inside `stack_panel`, lifted UI elements above animated backgrounds (`layer: 10`), and wired real Bedrock actions (`$play_button_target` / `button.menu_play`, `button.to_profile_screen`, `button.to_profile_or_skins_screen`, Settings, Marketplace, Achievements, Resume, Save & Quit, Respawn, and Main Menu).
- **10-Screen Compatibility & Global Bedrock Theme**: fixed `modifications[].value` array schema across all 9 modified screens so Minecraft Bedrock loads every screen cleanly, added `ui/_global_variables.json` and themed `textures/ui/*.png` + `.json` controls, and migrated background animation (`nomedesu_bg_common.json`) to a single-chain `stack_panel` with `clips_children: true` for smooth looping.
- **Error Checker Upgrade**: added a validation rule to detect invalid non-array `modifications[].value` definitions in Bedrock JSON UI files.
- **Patch Version Bump**: updated application, Windows installer, pack manifest metadata, and AI prompts from `0.3.7` to **`0.3.8`**.

> See all releases and changelogs on the [Releases](https://github.com/PondThiti/PEADDED/releases) page.

---

## Tech Stack

- **Desktop & Build**: Electron, TypeScript, Vite, esbuild, electron-builder (NSIS)
- **UI**: React 19, Lucide React
- **Pack & Media Processing**: `adm-zip`, `wasm-media-encoders`, `@resvg/resvg-js`

---

## Project Structure

```text
PEADDED/
├── assets/               # Source vector icon (SVG)
├── build/                # Generated app icons and NSIS installer script
├── scripts/              # Icon generation and Electron build scripts
└── src/
    ├── ai_providers/     # OpenAI-compatible API, Antigravity CLI, and file-edit protocol
    ├── error_checker/    # Resource Pack scanner and automated fixer
    ├── main/             # Electron main process, project/music stores, and pack generator
    ├── modes/            # Feature screens (Dashboard, GUI, Music, MCPE Music, Error Checker, AI, Projects, Settings)
    ├── preload/          # Secure IPC bridge between main and renderer
    ├── renderer/         # React application and media/audio conversion utilities
    ├── shared/           # Shared types, TH/EN i18n, GUI screen definitions, and MCPE music catalog
    └── ui/               # Sidebar, TopBar, AiChatPanel, design tokens, and stylesheets
```

---

## Development & Building from Source

### Requirements
- Windows 10 / 11 (x64)
- Node.js 20+

### Commands

```bash
# Install dependencies
npm install

# Run Vite dev server
npm run dev

# Type-check + build renderer and Electron main process
npm run build

# Launch the built Electron app
npm start

# Build Windows NSIS installer (.exe) into release/
npm run dist
```

---

## License

Released under the **MIT License**.
