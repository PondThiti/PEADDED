# PEADDED v0.3.4

เครื่องมือสร้างและดูแล Minecraft Bedrock Resource Pack แนว `NomeDesu_UI` พร้อมโหมดแก้เพลง ตรวจเช็ค Error สลับภาษา TH/EN และแถบ AI Agent

## โหมดหลัก
- **หน้าหลัก (Dashboard)**: แบนเนอร์แอนิเมชันแนว NomeDesu_UI, สถิติจริงของโปรเจกต์, ทางลัดโหมด และกิจกรรมล่าสุด
- **สร้าง GUI (GUI Creator)**: แก้ไขครบ 10 หน้าจอ ลากด้วยเมาส์ ตั้งข้อความปุ่มพร้อมหน้าปลายทางในเกม อัปโหลดพื้นหลังวิดีโอ/GIF ใส่อนิเมชัน Green Screen ตัดพื้นโปร่งใส ตั้งรูปหน้าปกโปรเจกต์ และส่งออก `.mcpack` / โฟลเดอร์ / ติดตั้งเข้า Minecraft
- **แต่งเพลงโปรเจกต์ (Music Editor)**: ถามก่อนเริ่มว่าจะเปลี่ยนเพลงหรือใช้เพลงเดิม รองรับ `.mp3/.ogg/.wav` แสดง Waveform, Play/Pause, ตัดช่วง, Loop, Volume และแปลงเป็น `.ogg`
- **สตูดิโอเพลง MCPE (MCPE Music Studio)**: แทนที่เพลงไหนในเกม Minecraft Bedrock ก็ได้ (เมนู โอเวอร์เวิลด์ ไบโอม เนเธอร์ ดิเอนด์ แผ่นเสียง) ตั้งรูปหน้าปกแพ็ก และมีปุ่ม Reset รายเพลง/ทั้งหมด + Undo
- **ตรวจเช็ค Error (Error Checker)**: สแกน `manifest.json`, `ui/_ui_defs.json`, `nomedesu_config/config.json`, เสียง และพาธรูป พร้อมขั้นตอนแก้ 1-2-3, ส่งให้ AI Agent และ Fix All + Undo
- **คลัง & โปรเจกต์ (Assets / Projects)**: แสดงรูปหน้าปกของทุกโปรเจกต์และ Addon ในเกม พร้อมเปลี่ยนรูปโปรเจกต์ได้ทั้ง GUI และเพลง
- **ผู้ช่วย AI (AI Agent)**: สลับได้ระหว่าง **API** (เข้ารหัส API Key ในเครื่อง) และ **Antigravity ภายในเครื่อง** (`agy.exe`) พร้อมแนบไฟล์และปุ่มลัด

## คำสั่งพัฒนา
```bash
npm run build
npm run dist
```
