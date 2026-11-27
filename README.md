<div align="center">

<img src="build/icon.png" alt="PEADDED Logo" width="96" height="96" />

# PEADDED

**All-in-one desktop studio for creating, editing, validating, and managing `GrangGlamTud Studio` Minecraft Bedrock Resource Packs on Windows.**

[![Version](https://img.shields.io/badge/version-0.3.9-6366f1?style=flat-square)](https://github.com/PondThiti/PEADDED/releases/tag/0.3.9)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0ea5e9?style=flat-square)](https://github.com/PondThiti/PEADDED/releases/latest)
[![Electron](https://img.shields.io/badge/Electron-React%2019%20%2B%20TypeScript-3b82f6?style=flat-square)](#tech-stack)
[![AI-Generated](https://img.shields.io/badge/AI--Generated-~95%25-8b5cf6?style=flat-square)](#origin--ai-transparency)
[![Origin](https://img.shields.io/badge/Made%20in-Thailand%20🇹🇭-ef4444?style=flat-square)](#origin--ai-transparency)
[![License](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)](package.json)

[Download Latest (v0.3.9)](https://github.com/PondThiti/PEADDED/releases/latest) · [What's New in 0.3.9](#whats-new-in-039) · [Key Features](#key-features) · [Build from Source](#development--building-from-source)

</div>

---

## Origin & AI Transparency

- **Origin:** Made in **Thailand** 🇹🇭
- **AI-Generated Code:** **~95% AI-generated** — the TypeScript, React, Electron, CSS, and build tooling in this repository were primarily written with AI assistance, while product vision, feature design, UI/UX feedback, testing, and release direction (~5%) are led by a human creator in Thailand.

---

## Download & Installation

1. Go to **[Releases](https://github.com/PondThiti/PEADDED/releases/latest)** and download **`PEADDED.Setup.0.3.9.exe`** (Windows x64).
2. Run the installer, choose your install directory, and finish setup (creates Desktop and Start Menu shortcuts automatically).
3. Supports installing `.mcpack` files directly into your Minecraft Bedrock `resource_packs` folder.

---

## Key Features

### 1. Dashboard
- Animated `GrangGlamTud Studio` hero banner with live project statistics.
- Clean, wide **Quick Launch** mode shortcuts (icon + name only) and full-width **Recent Activity** feed.

### 2. GUI Creator (`GrangGlamTud Studio`)
- **36 interactive Minecraft Bedrock UI screens + full Vanilla Game UI Library (189–205+ live game UI files)**: visually customize menus, HUD, containers, workstations, and dialogs — with an overflow-safe wrapping screen selector for the **All** view — plus browse, inspect, and author overrides for any vanilla `ui/*.json` file directly extracted from your installed Minecraft Bedrock `.brarchive` files.
- **Classic & Pocket UI support**: switch and export **both** Classic (PC) and Pocket (Mobile/Touch) profiles for Inventory (`ui/inventory_screen.json` & `ui/inventory_screen_pocket.json`) and Chest (`ui/chest_screen.json` & `ui/pocket_containers.json`).
- **Uniform & Separately Tunable Storage Grids (Mount / Inventory / Chest)**: edit grid labels and numeric fields freely without snap-back; all item slots stay square and uniform by default with an optional per-grid **Separate** override exported directly to Bedrock UI JSON (including `ui/horse_screen.json`).
- **Character & Profile Card Controls**: toggle the player card frame on/off, choose frame style, place the player name at **Top / Bottom / Left / Right / Hide**, and switch between live `#playername` or custom text.
- **Live Minecraft Settings Inspector**: pulls all real Bedrock settings categories and controls (`settings_screen.json` + `settings_sections/*.json`) directly from the game into the interactive preview.
- **Editable Subtitle/Credit Text & Loading Screen Minecraft Logo**: edit or remove title subtitles/credits (`v1.0.0 · PEADDED Creator`, Death Screen subtitle, etc.) on every screen, and customize the Loading Screen (`progress_screen`) Minecraft logo with a **custom image**, **custom text** (color, scale, alignment), **vanilla default**, or **hidden** mode.
- **Custom Fonts (`.ttf` / `.otf`) + Built-in Fonts + Real Text Alignment & Direction**: import custom fonts with live preview (`FontFace`) and vanilla-preserving `font/font_metadata.json` export, plus real **Left / Center / Right** alignment and **LTR / RTL** reading direction globally and per widget.
- **Seamless Animated Backgrounds & Overlays**: pick built-in anime presets or upload images, GIFs, or videos (`.mp4` / `.mov` / `.webm`) with automatic frame speed & frame count synchronization (up to **120 frames**), video-track duration trimming, black/duplicate loop-seam removal, and **3 loop modes** (**Smooth Crossfade**, **Ping-Pong**, **Standard Loop**), plus **Green Screen (`#00FF00`)** chroma-key animation support (up to **60 frames**).
- Custom pack icon (`pack_icon.png`) support and export to `.mcpack`, folder, or direct install into Minecraft Bedrock.

### 3. Project Music Editor
- Prompts whether to replace or keep existing project music before editing.
- **Multi-slot assignment**: apply one track to **all 6 slots at once** (`Apply to All`), select **GrangGlamTud (0–3)**, select **Game Music (Menu + Game)**, or check any custom combination of target slots in a single save.
- Supports `.mp3`, `.ogg`, and `.wav` with waveform preview, Play/Pause, trim range, loop toggle, volume control, `.ogg` conversion, and **re-editing previously saved tracks** (reload saved `.ogg` back into the editor to rename, re-trim, change volume/loop, move slots, or swap audio).

### 4. MCPE Music Studio
- Replace any Minecraft Bedrock in-game soundtrack across all categories: **Menu, Overworld, Biomes, Creative, Underwater, Nether, The End, and all 21 Music Discs** (including `Creator`, `Precipice`, `Tears`, and `Lava Chicken`).
- **Editable Pack Name & Description**: customize the MCPE Music Studio pack name/description directly, updating `manifest.json`, the installed pack folder, and `.mcpack` export filenames automatically.
- **Listen & Edit Current In-Game Tracks**: extracts vanilla `.ogg` tracks directly from your installed Minecraft Bedrock `.brarchive` files so you can preview or edit the current vanilla track (or any replaced track) inside the waveform editor.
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
- **Scoped Addon File Inspection**: the AI Agent can automatically list, search, and read any file inside the active addon folder (`PEADDED_READ`, `PEADDED_LIST`, `PEADDED_SEARCH`) — including `ui/chat_screen.json` and all UI definitions — strictly sandboxed via `realpath` checks so access outside the selected addon folder is always blocked.
- **Confirmation-first file editing**: whenever the AI proposes pack edits, PEADDED displays a file checklist and before/after diff for approval before writing to disk, complete with one-click **Undo**.

### 8. Settings & Help Center
- Instant **Thai ↔ English (`TH / EN`)** UI language toggle and **Dark / Light** theme switch.
- Auto-detect or manually pick your Minecraft Bedrock `resource_packs` folder and manage local user profiles.

---

## What's New in 0.3.9

- **Rebranded Studio to `GrangGlamTud Studio`**: updated branding and default labels across Dashboard, GUI Creator, Music Editor, Projects, Settings, AI Agent, and generated packs while keeping full compatibility with previously created projects.
- **Fixed GUI Creator `All` Screen Tab Overflow**: constrained the split grid (`minmax(0, 1fr)`) and wrapped the 36-screen tab selector into a compact scrollable bar so it never stretches off-screen.
- **Free-Typing & Uniform/Separate Mount Storage Grids**: fixed text/number input snap-back on container titles and grid controls, standardized uniform square slots across grids (e.g. `Mount Storage Grid` 5×3 & `Player Inventory` 9×3), and added a per-grid **Separate** toggle with real `ui/horse_screen.json` export.
- **Character & Profile Customization**: added toggles for showing/hiding the player card frame, frame style, and positioning the player name (**Top / Bottom / Left / Right / Hide**) with live `#playername` or custom text both in preview and in-game.
- **Stutter-Free Video Looping**: fixed video track duration parsing (`moov/stts`), first-frame seeking, trailing black/frozen frame trimming, and duplicate loop-seam removal; added **Smooth Crossfade** (default), **Ping-Pong**, and **Standard** loop modes in both live preview and exported packs.
- **Multi-Slot Music Editor Assignment**: select multiple slots at once or use one-click presets (**Apply to All 6 Slots**, **GrangGlamTud 0–3**, **Game Music**) when saving a track.
- **MCPE Music Studio Pack Renaming & Current Track Editing**: edit pack name & description directly (`manifest.json` + `.mcpack` output), and preview or edit vanilla in-game `.ogg` tracks extracted straight from Minecraft Bedrock `.brarchive` files alongside replaced tracks.
- **Sandboxed AI Addon File Inspection**: upgraded the AI Agent (both API and Antigravity) to autonomously inspect files inside the active addon folder (`PEADDED_READ`, `PEADDED_LIST`, `PEADDED_SEARCH`) with strict `realpath` boundary enforcement preventing any access outside the selected addon directory.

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
