'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import { ChartFrame } from '../charts/ChartFrame.js';

export interface DotPlotPoint {
  x: number;
  y: number;
  label?: string;
  hl?: boolean;
}

export interface DotPlotProps {
  points: DotPlotPoint[];
  title?: string;
  summary?: string;
  note?: string;
  xLabel?: string;
  yLabel?: string;
  className?: string;
  height?: number;
}

function extent(values: number[]): [number, number] {
  const nums = values.filter((v) => Number.isFinite(v));
  if (!nums.length) return [0, 1];
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  return lo === hi ? [lo - 1, hi + 1] : [lo, hi];
}

function sentence(points: DotPlotPoint[], summary?: string): string {
  if (summary) return summary;
  const n = points.length;
  if (!n) return 'No points.';
  const named = points.filter((p) => p.label).slice(0, 8).map((p) => `${p.label} (${p.x}, ${p.y})`);
  return `${n.toLocaleString('en-US')} points${named.length ? `: ${named.join('; ')}` : ''}${n > named.length ? '; …' : ''}.`;
}

/** High-density canvas scatter. The text summary is the accessible fallback. */
export function DotPlot({ points, title, summary, note, xLabel, yLabel, className, height = 280 }: DotPlotProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const text = sentence(points, summary);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      const parent = canvas.parentElement;
      const cssW = Math.max(160, parent?.clientWidth || canvas.clientWidth || 320);
      const cssH = height;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      const pad = 28;
      const [x0, x1] = extent(points.map((p) => p.x));
      const [y0, y1] = extent(points.map((p) => p.y));
      const xOf = (x: number) => pad + ((x - x0) / (x1 - x0)) * (cssW - pad * 2);
      const yOf = (y: number) => cssH - pad - ((y - y0) / (y1 - y0)) * (cssH - pad * 2);
      const ink = getComputedStyle(canvas).color || 'currentColor';
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(pad, pad / 2);
      ctx.lineTo(pad, cssH - pad);
      ctx.lineTo(cssW - pad / 2, cssH - pad);
      ctx.stroke();
      ctx.globalAlpha = 1;
      for (const p of points) {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        ctx.beginPath();
        ctx.fillStyle = ink;
        ctx.globalAlpha = p.hl ? 1 : 0.55;
        ctx.arc(xOf(p.x), yOf(p.y), p.hl ? 3.5 : 2.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (canvas.parentElement && ro) ro.observe(canvas.parentElement);
    window.addEventListener('resize', draw);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', draw);
    };
  }, [points, height]);

  const style = { height } as CSSProperties;
  return (
    <ChartFrame title={title} summary={text} note={note} className={className}>
      <canvas
        ref={canvasRef}
        className="craft-dotplot"
        style={style}
        role="img"
        aria-label={title ? `${title}. ${text}` : text}
      />
      <p className="craft-sr">{text}</p>
      {(xLabel || yLabel) ? <p className="craft-chart-frame__note">{[xLabel, yLabel].filter(Boolean).join(' · ')}</p> : null}
      <ol className="craft-dotplot-fallback craft-sr">
        {points.slice(0, 50).map((p, i) => (
          <li key={p.label ?? i}>{p.label ? `${p.label}: ` : ''}{p.x}, {p.y}</li>
        ))}
      </ol>
    </ChartFrame>
  );
}
