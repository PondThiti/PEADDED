import { useEffect, useRef } from 'react';
import { ArrowRight, Layers, Music, ShieldAlert } from 'lucide-react';
import { tr } from '../../shared/i18n';
import type { AppLanguage, ModeId } from '../../shared/types';

interface HeroAnimeBannerProps {
  version: string;
  lang: AppLanguage;
  userName: string;
  projectCount: number;
  onGetStarted: () => void;
  onNavigate: (mode: ModeId) => void;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  kind: 'petal' | 'star';
}

export function HeroAnimeBanner({
  version,
  lang,
  userName,
  projectCount,
  onGetStarted,
  onNavigate,
}: HeroAnimeBannerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 900;
    let height = 220;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(180, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const petals: Petal[] = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 53) % width,
      y: (i * 31) % height,
      vx: 0.42 + (i % 4) * 0.18,
      vy: 0.25 + (i % 3) * 0.14,
      size: i % 5 === 0 ? 4.5 : 3.2,
      rot: i * 0.7,
      vRot: 0.015 + (i % 3) * 0.008,
      kind: i % 4 === 0 ? 'star' : 'petal',
    }));

    let frame = 0;

    const render = () => {
      frame += 1;
      const t = frame * 0.018;

      const sky = ctx.createLinearGradient(0, 0, width, height);
      sky.addColorStop(0, '#121824');
      sky.addColorStop(0.55, '#192233');
      sky.addColorStop(1, '#261e2f');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      const moonX = width * 0.77;
      const moonY = height * 0.3;
      ctx.fillStyle = 'rgba(241, 245, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e2030';
      ctx.beginPath();
      ctx.arc(moonX + 7, moonY - 4, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 24) {
        const y = height * 0.74 + Math.sin(x * 0.009 + t) * 8 + Math.cos(x * 0.02 - t * 0.6) * 4;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 19, 28, 0.62)';
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 20) {
        const y = height * 0.84 + Math.sin(x * 0.013 - t * 0.8) * 6;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      for (const p of petals) {
        p.x += p.vx + Math.sin(t + p.rot) * 0.22;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.x > width + 12) p.x = -10;
        if (p.y > height + 12) {
          p.y = -10;
          p.x = (p.x + width * 0.35) % width;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.kind === 'petal') {
          ctx.fillStyle = 'rgba(248, 184, 206, 0.72)';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.35, p.size * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(191, 219, 254, 0.82)';
          ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <section className="hero-banner">
      <canvas ref={canvasRef} className="hero-canvas" />
      <div className="hero-scrim" />

      <div className="hero-content">
        <div className="hero-eyebrow">PEADDED v{version} · GrangGlamTud Studio</div>
        <h1 className="hero-title">{tr(lang, `สวัสดี ${userName}`, `Hi ${userName}`)}</h1>
        <p className="hero-desc">
          {projectCount > 0
            ? tr(
                lang,
                `มี ${projectCount} โปรเจกต์ในเครื่อง เลือกสร้าง GUI ใส่วิดีโอ/GIF หรือ Green Screen แก้เพลง และตรวจเช็ค Error ได้ทันที`,
                `You have ${projectCount} local ${projectCount === 1 ? 'project' : 'projects'}. Edit GUI screens with video/GIF/Green Screen, replace music, or scan errors right away.`,
              )
            : tr(
                lang,
                'สร้างแพ็ก GUI สไตล์ GrangGlamTud Studio ใส่พื้นหลังวิดีโอ/GIF อนิเมชัน Green Screen แทนที่เพลง .ogg และตรวจเช็ค Error ก่อนเข้าเกม',
                'Build GrangGlamTud Studio packs with video/GIF backgrounds, Green Screen animations, .ogg music replacements, and pre-game error checks.',
              )}
        </p>
        <div className="hero-actions">
          <button type="button" className="btn btn-primary" onClick={onGetStarted}>
            <span>{tr(lang, 'เริ่มต้นใช้งาน', 'Getting Started')}</span>
            <ArrowRight size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="btn"
            style={{ background: 'rgba(18, 22, 30, 0.75)', color: '#eef2fa', borderColor: 'rgba(255,255,255,0.18)' }}
            onClick={() => onNavigate('error_checker')}
          >
            {tr(lang, 'ตรวจเช็ค Error', 'Error Checker')}
          </button>
        </div>
      </div>

      <div className="hero-floating" aria-hidden="true">
        <div className="float-tile">
          <Layers size={21} strokeWidth={1.75} />
        </div>
        <div className="float-tile">
          <Music size={21} strokeWidth={1.75} />
        </div>
        <div className="float-tile">
          <ShieldAlert size={21} strokeWidth={1.75} />
        </div>
      </div>
    </section>
  );
}
