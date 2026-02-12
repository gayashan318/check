import { useEffect, useRef, useCallback } from 'react';

interface Props {
  history: number[];
  currentMultiplier?: number;
  isFlying: boolean;
  crashed: boolean;
}

export function LiveCrashGraph({ history, currentMultiplier = 1.0, isFlying, crashed }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    if (isFlying) {
      // Draw live multiplier curve
      const pad = { top: 20, right: 20, bottom: 30, left: 20 };
      const cw = w - pad.left - pad.right;
      const ch = h - pad.top - pad.bottom;

      // Background grid
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.top + (ch / 5) * i;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
      }

      // Draw exponential curve
      const maxY = Math.max(currentMultiplier * 1.2, 2);
      const points = 100;
      const gradient = ctx.createLinearGradient(0, h, 0, pad.top);
      gradient.addColorStop(0, crashed ? 'rgba(239,68,68,0)' : 'rgba(34,197,94,0)');
      gradient.addColorStop(1, crashed ? 'rgba(239,68,68,0.15)' : 'rgba(34,197,94,0.2)');

      ctx.beginPath();
      ctx.moveTo(pad.left, h - pad.bottom);
      for (let i = 0; i <= points; i++) {
        const t = i / points;
        const xVal = pad.left + t * cw;
        const mult = 1 + (currentMultiplier - 1) * Math.pow(t, 1.8);
        const yVal = h - pad.bottom - ((mult - 1) / (maxY - 1)) * ch;
        ctx.lineTo(xVal, Math.max(pad.top, yVal));
      }
      ctx.lineTo(pad.left + cw, h - pad.bottom);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();

      // Line
      ctx.beginPath();
      for (let i = 0; i <= points; i++) {
        const t = i / points;
        const xVal = pad.left + t * cw;
        const mult = 1 + (currentMultiplier - 1) * Math.pow(t, 1.8);
        const yVal = h - pad.bottom - ((mult - 1) / (maxY - 1)) * ch;
        if (i === 0) ctx.moveTo(xVal, Math.max(pad.top, yVal));
        else ctx.lineTo(xVal, Math.max(pad.top, yVal));
      }
      ctx.strokeStyle = crashed ? '#ef4444' : '#22c55e';
      ctx.lineWidth = 3;
      ctx.shadowColor = crashed ? '#ef4444' : '#22c55e';
      ctx.shadowBlur = 15;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Endpoint dot
      const endX = pad.left + cw;
      const endMult = currentMultiplier;
      const endY = h - pad.bottom - ((endMult - 1) / (maxY - 1)) * ch;

      ctx.beginPath();
      ctx.arc(endX, Math.max(pad.top, endY), 6, 0, Math.PI * 2);
      ctx.fillStyle = crashed ? '#ef4444' : '#22c55e';
      ctx.fill();

      // Glow on dot
      const glow = ctx.createRadialGradient(endX, Math.max(pad.top, endY), 0, endX, Math.max(pad.top, endY), 25);
      glow.addColorStop(0, crashed ? 'rgba(239,68,68,0.4)' : 'rgba(34,197,94,0.5)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(endX, Math.max(pad.top, endY), 25, 0, Math.PI * 2);
      ctx.fill();

      // Big multiplier text
      ctx.font = `bold ${crashed ? 42 : 48}px JetBrains Mono, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = crashed ? '#ef4444' : '#22c55e';
      ctx.shadowColor = crashed ? '#ef4444' : '#22c55e';
      ctx.shadowBlur = 20;
      ctx.fillText(`${currentMultiplier.toFixed(2)}x`, w / 2, h / 2 + 5);
      ctx.shadowBlur = 0;

      if (crashed) {
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.fillStyle = '#ef4444';
        ctx.fillText('CRASHED!', w / 2, h / 2 + 35);
      } else {
        ctx.font = '13px Inter, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillText('FLYING...', w / 2, h / 2 + 32);
      }

    } else {
      // Show history chart when not flying
      const points = history.slice(-50);
      if (points.length < 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.font = '14px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Loading crash data...', w / 2, h / 2);
        return;
      }

      const pad = { top: 25, right: 15, bottom: 30, left: 50 };
      const cw = w - pad.left - pad.right;
      const ch = h - pad.top - pad.bottom;

      const maxVal = Math.max(...points, 3);
      const minVal = Math.min(...points, 1);
      const yRange = maxVal - Math.max(1, minVal - 0.5);

      // Grid
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.top + (ch / 5) * i;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        const val = maxVal - (yRange / 5) * i;
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.font = '10px JetBrains Mono, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${val.toFixed(1)}x`, pad.left - 6, y + 3);
      }

      const xStep = cw / (points.length - 1);
      const getXY = (i: number, val: number) => ({
        x: pad.left + i * xStep,
        y: pad.top + ch - ((val - Math.max(1, minVal - 0.5)) / yRange) * ch,
      });

      // Fill
      const gradFill = ctx.createLinearGradient(0, pad.top, 0, h - pad.bottom);
      gradFill.addColorStop(0, 'rgba(34,197,94,0.12)');
      gradFill.addColorStop(1, 'rgba(34,197,94,0)');

      ctx.beginPath();
      const first = getXY(0, points[0]);
      ctx.moveTo(first.x, h - pad.bottom);
      ctx.lineTo(first.x, first.y);
      for (let i = 1; i < points.length; i++) {
        const p = getXY(i, points[i]);
        ctx.lineTo(p.x, p.y);
      }
      ctx.lineTo(getXY(points.length - 1, points[points.length - 1]).x, h - pad.bottom);
      ctx.closePath();
      ctx.fillStyle = gradFill;
      ctx.fill();

      // Line
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < points.length; i++) {
        const p = getXY(i, points[i]);
        ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Dots
      for (let i = 0; i < points.length; i++) {
        const p = getXY(i, points[i]);
        const isRed = points[i] < 2;
        const isLast = i === points.length - 1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, isLast ? 5 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = isRed ? '#ef4444' : '#22c55e';
        ctx.fill();

        if (isLast) {
          const dotGlow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 12);
          dotGlow.addColorStop(0, isRed ? 'rgba(239,68,68,0.4)' : 'rgba(34,197,94,0.4)');
          dotGlow.addColorStop(1, 'transparent');
          ctx.fillStyle = dotGlow;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2x reference line
      const twoXY = getXY(0, 2);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, twoXY.y);
      ctx.lineTo(w - pad.right, twoXY.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.font = '9px JetBrains Mono, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('2.00x', w - pad.right + 3, twoXY.y + 3);
    }
  }, [history, currentMultiplier, isFlying, crashed]);

  useEffect(() => {
    const animate = () => {
      draw();
      animRef.current = requestAnimationFrame(animate);
    };
    animate();
    return () => cancelAnimationFrame(animRef.current);
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full"
      style={{ display: 'block' }}
    />
  );
}
