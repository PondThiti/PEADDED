<div align="center">

<img src="build/icon.png" alt="PEADDED Logo" width="96" height="96" />

# PEADDED

**เครื่องมือสร้าง แก้ไข ตรวจสอบ และจัดการ Minecraft Bedrock Resource Pack แนว `NomeDesu_UI` แบบครบวงจรสำหรับ Windows**

[![Version](https://img.shields.io/badge/version-0.3.5-6366f1?style=flat-square)](https://github.com/PondThiti/PEADDED/releases/tag/0.3.5)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0ea5e9?style=flat-square)](https://github.com/PondThiti/PEADDED/releases/latest)
[![Electron](https://img.shields.io/badge/Electron-React%2019%20%2B%20TypeScript-3b82f6?style=flat-square)](#เทคโนโลยีที่ใช้)
[![License](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)](package.json)

[ดาวน์โหลดเวอร์ชันล่าสุด (v0.3.5)](https://github.com/PondThiti/PEADDED/releases/latest) · [มีอะไรใหม่ใน 0.3.5](#มีอะไรใหม่ในเวอร์ชัน-035) · [ฟีเจอร์หลัก](#ฟีเจอร์หลัก) · [คำสั่งพัฒนา](#การพัฒนาและบิลด์จากซอร์สโค้ด)

</div>

---

## ดาวน์โหลดและติดตั้ง

1. ไปที่หน้า **[Releases](https://github.com/PondThiti/PEADDED/releases/latest)** แล้วดาวน์โหลดตัวติดตั้ง **`PEADDED Setup 0.3.5.exe`** (Windows x64)
2. เปิดไฟล์ตัวติดตั้ง เลือกโฟลเดอร์ที่ต้องการติดตั้ง แล้วกดติดตั้ง (สร้างชอร์ตคัตบน Desktop และ Start Menu ให้อัตโนมัติ)
3. รองรับการเปิด/ติดตั้งไฟล์ `.mcpack` เข้าโฟลเดอร์ `resource_packs` ของ Minecraft Bedrock ได้ทันที

---

## ฟีเจอร์หลัก

### 1. หน้าหลัก (Dashboard)
- แบนเนอร์แอนิเมชันแนว `NomeDesu_UI` พร้อมสรุปสถิติโปรเจกต์จริง
- ทางลัดเข้าสู่โหมดต่าง ๆ และบันทึกกิจกรรมล่าสุด

### 2. สร้าง GUI (GUI Creator — NomeDesu_UI Studio)
- **แก้ไขครบ 10 หน้าจอ** (`start_screen`, `play_screen`, `settings_screen`, `hud_screen`, `pause_screen`, `inventory_screen`, `chest_screen`, `chat_screen`, `death_screen`, `progress_screen`)
- **ลากและย่อ-ขยาย Widget ด้วยเมาส์** พร้อมกำหนดข้อความปุ่มและหน้าปลายทางในเกมได้ทุกปุ่ม
- **พื้นหลังและเอฟเฟกต์เคลื่อนไหว**: เลือกพรีเซ็ตแอนิเมชัน หรืออัปโหลดรูปภาพ / GIF / วิดีโอ (`.mp4` / `.webm`) และรองรับอนิเมชัน **Green Screen (`#00FF00`)** สำหรับตัดพื้นหลังโปร่งใส
- ตั้งรูปหน้าปกโปรเจกต์ (`pack_icon.png`) และส่งออกเป็น `.mcpack` / โฟลเดอร์ หรือติดตั้งเข้า Minecraft Bedrock โดยตรง

### 3. แต่งเพลงโปรเจกต์ (Music Editor)
- ถามก่อนเริ่มว่าจะเปลี่ยนเพลงหรือใช้เพลงเดิม
- รองรับไฟล์ `.mp3`, `.ogg`, `.wav` พร้อมแสดง Waveform, Play/Pause, ตัดช่วงเวลา, Loop, ปรับระดับเสียง และแปลงเป็น `.ogg` สำหรับ Resource Pack

### 4. สตูดิโอเพลง MCPE (MCPE Music Studio)
- แทนที่เพลงในเกม Minecraft Bedrock ได้ทุกหมวดหมู่: **หน้าเมนู, โอเวอร์เวิลด์, ไบโอม, ครีเอทีฟ, ใต้น้ำ, เนเธอร์, ดิเอนด์ และแผ่นเสียง (Music Discs)**
- ตั้งรูปหน้าปกแพ็ก พร้อมปุ่ม **Reset** รายเพลงหรือรีเซ็ตทั้งหมด และ **Undo** กันพลาด

### 5. ตรวจเช็ค Error (Error Checker)
- สแกนตรวจสอบ `manifest.json`, `ui/_ui_defs.json`, `nomedesu_config/config.json`, ไฟล์เสียง และพาธรูปภาพในแพ็ก
- แสดงขั้นตอนการแก้แบบ 1-2-3 พร้อมปุ่ม **`Fix [จำนวน] all`** ที่แก้อัตโนมัติส่วนที่แก้ได้ทันที และส่งรายการที่ต้องแก้โค้ดให้ AI Agent ช่วยจัดเตรียมการแก้ไข พร้อมปุ่ม **Undo**

### 6. คลัง & โปรเจกต์ (Assets / Projects)
- รวมการจัดการ **โปรเจกต์ GUI**, **โปรเจกต์เพลง MCPE Music Studio** และ **Addon / Resource Pack ที่ติดตั้งใน Minecraft** ไว้ในหน้าเดียว
- เปลี่ยนรูปหน้าปกโปรเจกต์ เปิดโฟลเดอร์ สแกน Error และ **ลบรายการได้ทุกกลุ่มพร้อมเลือกได้ว่าจะย้ายไปถังขยะ (Recycle Bin) หรือลบถาวร (Permanent Delete)**

### 7. ผู้ช่วย AI (AI Agent)
- สลับโหมดได้ 2 แบบ:
  - **API (OpenAI-compatible)**: รองรับ Google Gemini, OpenAI, OpenRouter, Ollama หรือ Custom Endpoint, เข้ารหัส API Key เก็บไว้ในเครื่อง, **พิมพ์ชื่อ Model เองได้อิสระ** และปรับระดับ Effort ได้
  - **Antigravity ภายในเครื่อง (`agy.exe`)**: ดึงรายชื่อโมเดลและระดับ Effort ที่รองรับโดยอัตโนมัติ
- **แก้ไขไฟล์พร้อมถามยืนยัน**: เมื่อ AI เสนอแก้ไขไฟล์ในโปรเจกต์ จะแสดงรายการไฟล์และ Diff เปรียบเทียบก่อน-หลังให้ผู้ใช้เลือกและกดยืนยันก่อนเขียนลงดิสก์ทุกครั้ง พร้อมปุ่ม **Undo**

### 8. ตั้งค่า & สลับภาษา (Settings & Help Center)
- สลับภาษา **ไทย ↔ อังกฤษ (`TH / EN`)** และธีม **Dark / Light** ได้ทันที
- ตรวจหาและเลือกโฟลเดอร์ `resource_packs` ของ Minecraft Bedrock และจัดการโปรไฟล์ผู้ใช้

---

## มีอะไรใหม่ในเวอร์ชัน 0.3.5

- **โหมด API พิมพ์ชื่อ Model เองได้โดยตรง**: ถอดตัวเลือก Dropdown ออกเพื่อให้ผู้ใช้พิมพ์ชื่อโมเดลของทุกผู้ให้บริการ / Proxy ได้อย่างอิสระ ปุ่ม Preset กรอกเฉพาะ Base URL ไม่ทับชื่อโมเดล และปรับระบบทดสอบการเชื่อมต่อให้รองรับโมเดลแบบ custom/alias
- **ลบรายการใน Assets / Projects พร้อมตัวเลือกการลบ**: ลบได้ครบทั้งโปรเจกต์ GUI, โปรเจกต์เพลง MCPE Music Studio และ Addon/แพ็กที่ติดตั้งใน Minecraft พร้อมหน้าต่างยืนยันให้เลือกระหว่าง **ย้ายไปถังขยะ (Recycle Bin)** หรือ **ลบถาวร (Permanent Delete)**
- **อัปเดตเวอร์ชันระบบเป็น `0.3.5`** ครบทั้งตัวแอป, ตัวติดตั้ง, `manifest.json` ที่สร้าง และ AI Prompt

> ดูประวัติการเปลี่ยนแปลงทั้งหมดได้ที่ [Releases](https://github.com/PondThiti/PEADDED/releases)

---

## เทคโนโลยีที่ใช้

- **Desktop & Build**: Electron, TypeScript, Vite, esbuild, electron-builder (NSIS)
- **UI**: React 19, Lucide React
- **Pack & Media**: `adm-zip`, `wasm-media-encoders`, `@resvg/resvg-js`

---

## โครงสร้างโปรเจกต์

```text
PEADDED/
├── assets/               # ไอคอนต้นฉบับ (SVG)
├── build/                # ไอคอนและสคริปต์ตัวติดตั้ง NSIS
├── scripts/              # สคริปต์สร้างไอคอนและบิลด์ Electron
└── src/
    ├── ai_providers/     # ระบบเชื่อมต่อ API, Antigravity CLI และโปรโตคอลแก้ไฟล์
    ├── error_checker/    # ระบบสแกนและแก้อัตโนมัติ Error ของ Resource Pack
    ├── main/             # Electron Main Process, Project/Music Store และ Pack Generator
    ├── modes/            # หน้าจอแต่ละโหมด (Dashboard, GUI, Music, MCPE Music, Error Checker, AI, Projects, Settings)
    ├── preload/          # IPC Bridge ระหว่าง Main และ Renderer
    ├── renderer/         # แอปฝั่ง React และยูทิลิตี้ประมวลผลสื่อ
    ├── shared/           # Types, i18n (TH/EN), GUI Screens และ MCPE Music Catalog
    └── ui/               # Sidebar, TopBar, AiChatPanel และ Styles
```

---

## การพัฒนาและบิลด์จากซอร์สโค้ด

### ความต้องการของระบบ
- Windows 10 / 11 (x64)
- Node.js 20 ขึ้นไป

### คำสั่งใช้งาน

```bash
# ติดตั้ง dependencies
npm install

# รันโหมดพัฒนา (Vite)
npm run dev

# ตรวจ TypeScript + บิลด์ Renderer & Main Process
npm run build

# เปิดแอปจากไฟล์ที่บิลด์แล้ว
npm start

# บิลด์ตัวติดตั้ง Windows (.exe) ลงโฟลเดอร์ release/
npm run dist
```

---

## ใบอนุญาต (License)

เผยแพร่ภายใต้สัญญาอนุญาต **MIT License**
