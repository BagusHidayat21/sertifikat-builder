/**
 * SVG path builders for guilloché, the fine interlaced line patterns printed on banknotes and
 * diplomas. Used as decoration on the site (certificate specimen, call-to-action panel).
 * Pure functions: they only return path strings, so they are cheap to render on the server.
 */

/** Rounds to 2 decimals so the markup stays small. */
function round(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export interface WaveTileOptions {
  /** Width of one tile, which is one full wavelength. */
  width: number;
  /** Height of the band the waves fill. */
  height: number;
  /** Number of interlaced waves, evenly shifted in phase. */
  count: number;
  /** Points per wave; more is smoother. */
  samples?: number;
}

/**
 * One repeatable tile of interlaced sine waves (use it inside an SVG <pattern>).
 * Each wave starts and ends at the same height, so tiles join without a visible seam.
 */
export function waveTilePaths({ width, height, count, samples = 24 }: WaveTileOptions): string[] {
  const middle = height / 2;
  const amplitude = height / 2 - 0.25;
  return Array.from({ length: count }, (_, wave) => {
    const phase = (wave / count) * Math.PI * 2;
    const points = Array.from({ length: samples + 1 }, (_, i) => {
      const x = (i / samples) * width;
      const y = middle + amplitude * Math.sin((x / width) * Math.PI * 2 + phase);
      return `${round(x)} ${round(y)}`;
    });
    return `M${points.join("L")}`;
  });
}

export interface RosetteOptions {
  cx: number;
  cy: number;
  /** Radius of the fixed circle. */
  outer: number;
  /** Radius of the rolling circle. Keep outer/inner a ratio of small integers to close the curve. */
  inner: number;
  /** Distance of the pen from the rolling circle's centre. */
  pen: number;
  /** Points along the whole curve. */
  samples?: number;
}

/**
 * A rosette (hypotrochoid, the "spirograph" curve) centred on (cx, cy).
 * The path is closed: it returns to its starting point.
 */
export function rosettePath({ cx, cy, outer, inner, pen, samples = 720 }: RosetteOptions): string {
  const turns = inner / greatestCommonDivisor(outer, inner);
  const end = Math.PI * 2 * turns;
  const difference = outer - inner;
  const points = Array.from({ length: samples }, (_, i) => {
    const t = (i / samples) * end;
    const x = cx + difference * Math.cos(t) + pen * Math.cos((difference / inner) * t);
    const y = cy + difference * Math.sin(t) - pen * Math.sin((difference / inner) * t);
    return `${round(x)} ${round(y)}`;
  });
  return `M${points.join("L")}Z`;
}

function greatestCommonDivisor(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) [x, y] = [y, x % y];
  return x || 1;
}
