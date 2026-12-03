import { useId } from "react";
import { rosettePath, waveTilePaths } from "@/lib/render/guilloche";

const BAND = 7; // thickness of the border band, in viewBox units (the certificate is 297 × 210)
const TILE = 14;
const waves = waveTilePaths({ width: TILE, height: BAND, count: 3 });
const rosette = rosettePath({ cx: 0, cy: 0, outer: 10, inner: 3, pen: 6 });

/**
 * Banknote-style border for the certificate specimen: interlaced waves along the edges and a
 * rosette in each corner. Decorative only (aria-hidden). Colour follows `currentColor`.
 */
export function GuillocheFrame({ className }: { className?: string }) {
  const id = useId();
  const across = `${id}-across`;
  const down = `${id}-down`;
  const inset = 6;
  const width = 297 - inset * 2;
  const height = 210 - inset * 2;

  return (
    <svg viewBox="0 0 297 210" className={className} aria-hidden="true" focusable="false">
      <defs>
        <pattern id={across} width={TILE} height={BAND} patternUnits="userSpaceOnUse">
          {waves.map((d) => (
            <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="0.35" />
          ))}
        </pattern>
        <pattern
          id={down}
          width={TILE}
          height={BAND}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(90)"
        >
          {waves.map((d) => (
            <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="0.35" />
          ))}
        </pattern>
      </defs>

      <rect x={inset} y={inset} width={width} height={BAND} fill={`url(#${across})`} />
      <rect x={inset} y={210 - inset - BAND} width={width} height={BAND} fill={`url(#${across})`} />
      <rect x={inset} y={inset} width={BAND} height={height} fill={`url(#${down})`} />
      <rect x={297 - inset - BAND} y={inset} width={BAND} height={height} fill={`url(#${down})`} />

      <rect
        x={inset + BAND + 2}
        y={inset + BAND + 2}
        width={width - BAND * 2 - 4}
        height={height - BAND * 2 - 4}
        fill="none"
        stroke="currentColor"
        strokeWidth="0.3"
      />

      {[
        [inset + BAND / 2, inset + BAND / 2],
        [297 - inset - BAND / 2, inset + BAND / 2],
        [inset + BAND / 2, 210 - inset - BAND / 2],
        [297 - inset - BAND / 2, 210 - inset - BAND / 2],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <circle r="13" className="fill-paper" />
          <path d={rosette} fill="none" stroke="currentColor" strokeWidth="0.3" />
        </g>
      ))}
    </svg>
  );
}
