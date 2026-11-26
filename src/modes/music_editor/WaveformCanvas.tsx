import { useEffect, useRef } from 'react';

interface WaveformCanvasProps {
  peaks: number[];
  duration: number;
  currentTime: number;
  trimStart: number;
  trimEnd: number;
  onSeek: (sec: number) => void;
}

export function WaveformCanvas({
  peaks,
  duration,
  currentTime,
  trimStart,
  trimEnd,
  onSeek,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(300, Math.floor(canvas.clientWidth));
    const height = 120;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);

    const safeDur = Math.max(0.01, duration);
    const startX = (trimStart / safeDur) * width;
    const endX = (trimEnd / safeDur) * width;

    // Highlight active trimmed range
    ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
    ctx.fillRect(startX, 0, Math.max(2, endX - startX), height);

    const barCount = peaks.length || 1;
    const step = width / barCount;
    const midY = height / 2;

    for (let i = 0; i < barCount; i++) {
      const x = i * step;
      const barTime = (i / barCount) * safeDur;
      const inRegion = barTime >= trimStart && barTime <= trimEnd;
      const isPlayed = barTime <= currentTime && inRegion;
      const amp = Math.max(0.06, Math.min(1, peaks[i] || 0));
      const barH = amp * (height * 0.78);

      ctx.fillStyle = isPlayed
        ? '#3b82f6'
        : inRegion
          ? 'rgba(148, 163, 184, 0.85)'
          : 'rgba(100, 116, 139, 0.32)';
      ctx.fillRect(x + 1, midY - barH / 2, Math.max(2, step - 2), barH);
    }

    // Trim boundary lines
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(startX, 0, 2, height);
    ctx.fillRect(Math.max(0, endX - 2), 0, 2, height);

    // Playhead
    const playX = Math.max(0, Math.min(width - 2, (currentTime / safeDur) * width));
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(playX, 0, 2, height);
  }, [peaks, duration, currentTime, trimStart, trimEnd]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  return <canvas ref={canvasRef} className="waveform-canvas" onClick={handleClick} />;
}
