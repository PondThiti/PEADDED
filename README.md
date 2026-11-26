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
- **36 interactive Minecraft Bedrock UI screens + full Vanilla Game UI Library (189–205+ live game UI files)**: visually customize menus, HUD, containers, workstations, and dialogs — plus browse, inspect, and author overrides for any vanilla `ui/*.json` file directly extracted from your installed Minecraft Bedrock `.brarchive` files.
- **Classic & Pocket UI support**: switch and export **both** Classic (PC) and Pocket (Mobile/Touch) profiles for Inventory (`ui/inventory_screen.json` & `ui/inventory_screen_pocket.json`) and Chest (`ui/chest_screen.json` & `ui/pocket_containers.json`).
- **Live Minecraft Settings Inspector**: pulls all real Bedrock settings categories and controls (`settings_screen.json` + `settings_sections/*.json`) directly from the game into the interactive preview.
- **Editable Subtitle/Credit Text & Loading Screen Minecraft Logo**: edit or remove title subtitles/credits (`v1.0.0 · PEADDED Creator`, Death Screen subtitle, etc.) on every screen, and customize the Loading Screen (`progress_screen`) Minecraft logo with a **custom image**, **custom text** (color, scale, alignment), **vanilla default**, or **hidden** mode.
- **Custom Fonts (`.ttf` / `.otf`) + Built-in Fonts + Real Text Alignment & Direction**: import custom fonts with live preview (`FontFace`) and vanilla-preserving `font/font_metadata.json` export, plus real **Left / Center / Right** alignment and **LTR / RTL** reading direction globally and per widget.
- **Animated backgrounds & overlays**: pick built-in anime presets or upload images, GIFs, or videos (`.mp4` / `.mov` / `.webm`) with automatic frame speed & frame count synchronization (up to **120 frames**), plus **Green Screen (`#00FF00`)** chroma-key animation support (up to **60 frames**).
- Custom pack icon (`pack_icon.png`) support and export to `.mcpack`, folder, or direct install into Minecraft Bedrock.

### 3. Project Music Editor
- Prompts whether to replace or keep existing project music before editing.
- Supports `.mp3`, `.ogg`, and `.wav` with waveform preview, Play/Pause, trim range, loop toggle, volume control, `.ogg` conversion, and **re-editing previously saved tracks** (reload saved `.ogg` back into the editor to rename, re-trim, change volume/loop, move slots, or swap audio).

### 4. MCPE Music Studio
- Replace any Minecraft Bedrock in-game soundtrack across all categories: **Menu, Overworld, Biomes, Creative, Underwater, Nether, The End, and all 21 Music Discs** (including `Creator`, `Precipice`, `Tears`, and `Lava Chicken`).
- Displays **real pixelated Minecraft Music Disc artwork** extracted directly from game assets (with crisp pixel-art SVG fallback).
- Custom pack cover icon plus per-track **Edit**, **Reset**, global **Reset All**, and **Undo** protection.

### 5. Error Checker & In-Game Content Log Inspector
- **Deep Bedrock Runtime Validation**: validates against a live registry of vanilla UI namespaces, controls, and textures extracted from Minecraft Bedrock — catching unknown vanilla controls (`hud_player` → `hud_player_renderer`), unresolved `@namespace.control` references, invalid bindings (`#death_score`, `#progress_loading_tip`), unsupported animation expressions, unknown fonts, missing custom font files, legacy `sound_definitions.json` schemas, missing textures, invalid 9-slice metadata, and duplicate JSON keys.
- **In-Game Content Log Tab**: inspects Minecraft Bedrock `ContentLog__*.txt` files directly, checks `options.txt` (`content_log_file` / `content_log_gui`), provides one-click Content Log enablement (with backup), and sends parsed in-game errors straight to the AI Agent.
- Provides numbered 1-2-3 fix instructions and a **`Fix [count] all`** button with **Undo** support.

### 6. Assets / Projects
- Manage **GUI projects**, **MCPE Music Studio projects**, and **installed Minecraft Bedrock packs** from one place.
- Change pack icons, open folders, launch error scans, and delete items with a confirmation dialog letting you choose between **Move to Recycle Bin** or **Permanent Delete**.

### 7. AI Agent
- Switch seamlessly between two providers:
  - **API (OpenAI-compatible)**: works with Google Gemini, OpenAI, OpenRouter, Ollama, or any custom endpoint, stores API keys encrypted locally, and lets you type any model name directly in **`Model (Custom)`** with a clean distraction-free interface.
  - **Local Antigravity (`agy.exe`)**: automatically discovers available models and supported effort levels.
- **Confirmation-first file editing**: whenever the AI proposes pack edits, PEADDED displays a file checklist and before/after diff for approval before writing to disk, complete with one-click **Undo**.

### 8. Settings & Help Center
- Instant **Thai ↔ English (`TH / EN`)** UI language toggle and **Dark / Light** theme switch.
- Auto-detect or manually pick your Minecraft Bedrock `resource_packs` folder and manage local user profiles.

---

## What's New in 0.3.8

- **Editable Subtitles & Credits on Every Screen**: removed the hardcoded `v1.0.0 · PEADDED Creator` subtitle from Death Screen and non-Start screens; every title widget now has an editable/clearable subtitle field alongside editable Author and Version settings.
- **Loading Screen Minecraft Logo Customizer**: replace the `progress_screen` Minecraft logo with a custom PNG image, styled custom text, vanilla default, or hidden mode (properly removing vanilla `title_panel_content` & `realms_title_image` in-game).
- **Classic & Pocket Inventory / Chest Support**: added full visual editors, quick Classic ↔ Pocket switcher banners, and Bedrock exports for `ui/inventory_screen.json`, `ui/inventory_screen_pocket.json`, `ui/chest_screen.json`, and `ui/pocket_containers.json`.
- **Custom `.ttf`/`.otf` Fonts + Real Text Alignment & LTR/RTL Direction**: import custom fonts with instant `FontFace` preview and vanilla-safe `font/font_metadata.json` export, plus real `left`/`center`/`right` alignment and `ltr`/`rtl` reading direction across buttons, titles, panels, and labels.
- **Live Vanilla Game Data & All Game UIs Library**: built a native `.brarchive` extractor to pull **15 real Bedrock settings categories** into the Settings preview, **21 official Music Disc PNGs** into MCPE Music Studio, and **200+ vanilla game UI files** into the built-in Game UI Library with live JSON inspection and custom override editing (36 visual drag-and-drop screens total).
- **Music Editor Track Re-Editing & Music Disc Icons**: reload any previously saved `.ogg` track back into the waveform editor to modify, trim, rename, or move slots; added authentic Minecraft Music Disc images to MCPE Music Studio.
- **Cleaner API Settings**: hid Model & Effort dropdowns when using the API provider so users simply enter their model in **`Model (Custom)`** (Antigravity Model & Effort controls remain available when using Antigravity).
- **Deep Bedrock Runtime Error Checker + In-Game Content Log Inspector**: catches real in-game errors against vanilla Bedrock namespaces/controls/bindings/animations/fonts/sounds/textures, fixed all 6 real runtime issues in generated packs (`hud_player_renderer`, `#death_reason_text`, `progress_screen`, `version_badge`, `nomedesu_anim.json`, `sound_definitions.json` `1.14.0` schema), and added an In-Game Content Log tab with one-click `options.txt` logging enablement.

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
