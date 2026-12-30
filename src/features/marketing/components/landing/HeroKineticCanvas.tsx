"use client";

import { useEffect, useRef } from "react";

/**
 * Full-bleed generative Guilloché wave field (Awwwards kinetic canvas).
 * Draws harmonic security-engraving threads across the pure white canvas that
 * organically ripple, bend, and illuminate in Royal Cobalt & Verified Emerald
 * around the visitor's cursor and scroll position.
 */
export function HeroKineticCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let width = 0;
    let height = 0;
    let time = 0;

    const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false, strength: 0 };
    let scrollOffset = 0;

    const parseRgb = (token: string, fallback: [number, number, number]): [number, number, number] => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
      const parts = raw ? raw.split(/\s+/).map(Number) : [];
      return parts.length === 3 && parts.every(Number.isFinite)
        ? [parts[0], parts[1], parts[2]]
        : fallback;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.tx = e.clientX - rect.left;
      pointer.ty = e.clientY - rect.top;
      pointer.active =
        pointer.tx >= 0 && pointer.tx <= rect.width && pointer.ty >= 0 && pointer.ty <= rect.height;
    };

    const onScroll = () => {
      scrollOffset = Math.min(window.scrollY, 800);
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      const lineRgb = parseRgb("--c-line", [226, 232, 240]);
      const brandRgb = parseRgb("--c-brand", [29, 78, 216]);
      const verifiedRgb = parseRgb("--c-verified", [5, 150, 105]);

      // Smoothly ease cursor position and touch intensity (like water settling after touch)
      const targetStrength = pointer.active ? 1 : 0;
      pointer.strength += (targetStrength - pointer.strength) * 0.06;
      if (pointer.active) {
        if (pointer.x < -1000) {
          pointer.x = pointer.tx;
          pointer.y = pointer.ty;
        } else {
          pointer.x += (pointer.tx - pointer.x) * 0.085;
          pointer.y += (pointer.ty - pointer.y) * 0.085;
        }
      }

      const lines = 16;
      const centerY = height * 0.56 - scrollOffset * 0.14;
      const spread = Math.min(height * 0.58, 420);
      const stepX = Math.max(10, Math.floor(width / 96));
      const sigma = 155;
      const invTwoSigmaSq = 1 / (2 * sigma * sigma);
      const pts: Array<{ x: number; y: number }> = [];

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (let i = 0; i < lines; i++) {
        const norm = i / (lines - 1); // 0..1
        const baseY = centerY + (norm - 0.5) * spread;
        const phase = i * 0.34;
        const amp = 18 + Math.sin(norm * Math.PI) * 26;

        pts.length = 0;
        let maxInfluence = 0;

        for (let x = -stepX * 2; x <= width + stepX * 2; x += stepX) {
          const nx = x / Math.max(width, 1);
          const wave1 = Math.sin(nx * 5.0 + time * 0.62 + phase) * amp;
          const wave2 = Math.cos(nx * 8.6 - time * 0.36 + phase * 1.35) * (amp * 0.24);
          let y = baseY + wave1 + wave2;

          if (pointer.strength > 0.004 && pointer.x > -1000) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const distSq = dx * dx + dy * dy;
            // Pure Gaussian envelope — C∞ smooth with zero hard edge or crease
            const falloff = Math.exp(-distSq * invTwoSigmaSq) * pointer.strength;
            if (falloff > 0.001) {
              const dist = Math.sqrt(distSq);
              maxInfluence = Math.max(maxInfluence, falloff);
              // Smoothly parts water around cursor (goes smoothly through 0 at dy = 0)
              const part = (dy / sigma) * falloff * 58;
              // Gentle broad concentric ripple radiating outward
              const ripple = Math.sin(dist * 0.022 - time * 2.2) * falloff * 11;
              y += part + ripple;
            }
          }

          pts.push({ x, y });
        }

        // Draw smooth tangent-continuous curve via quadratic midpoint interpolation
        ctx.beginPath();
        if (pts.length > 2) {
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let k = 1; k < pts.length - 1; k++) {
            const mx = (pts[k].x + pts[k + 1].x) * 0.5;
            const my = (pts[k].y + pts[k + 1].y) * 0.5;
            ctx.quadraticCurveTo(pts[k].x, pts[k].y, mx, my);
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(last.x, last.y);
        }

        // Balanced editorial modulation: softly visible at rest, gently brightened on hover
        const isEmeraldThread = i % 5 === 2;
        const isPrimaryCobalt = i % 3 === 0;
        const baseWidth = isEmeraldThread || isPrimaryCobalt ? 1.0 : 0.85;

        if (isEmeraldThread || isPrimaryCobalt) {
          const rgb = isEmeraldThread ? verifiedRgb : brandRgb;
          const baseAlpha = isEmeraldThread ? 0.16 : 0.14;
          ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(baseAlpha + maxInfluence * 0.22).toFixed(3)})`;
        } else {
          const mix = Math.min(1, maxInfluence * 0.65);
          const r = Math.round(lineRgb[0] + (brandRgb[0] - lineRgb[0]) * mix);
          const g = Math.round(lineRgb[1] + (brandRgb[1] - lineRgb[1]) * mix);
          const b = Math.round(lineRgb[2] + (brandRgb[2] - lineRgb[2]) * mix);
          const alpha = 0.58 - mix * 0.2;
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        }
        ctx.lineWidth = baseWidth + maxInfluence * 0.35;

        ctx.stroke();
      }

      if (!reduceMotion) {
        time += 0.012;
        rafId = window.requestAnimationFrame(draw);
      }
    };

    resize();
    onScroll();
    draw();

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full [mask-image:radial-gradient(ellipse_90%_85%_at_56%_52%,#000_42%,transparent_100%)]"
    />
  );
}
