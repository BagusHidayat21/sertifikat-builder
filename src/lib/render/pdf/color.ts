import { rgb, type RGB } from "pdf-lib";

const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  orange: "#ffa500",
  purple: "#800080",
  pink: "#ffc0cb",
  cyan: "#00ffff",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  navy: "#000080",
  gold: "#ffd700",
};

/** Canvas colour string (#rgb, #rrggbb, #rrggbbaa, rgb(), rgba(), common named colours) to pdf-lib RGB. */
export function parsePdfColor(value: string): { color: RGB; alpha: number } {
  const raw = value.trim().toLowerCase();
  if (raw === "transparent") return { color: rgb(1, 1, 1), alpha: 0 };
  const v = NAMED_COLORS[raw] ?? raw;
  let hex = v.startsWith("#") ? v.slice(1) : "";
  if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join("");
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) {
    const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
    return {
      color: rgb(n(0) / 255, n(2) / 255, n(4) / 255),
      alpha: hex.length === 8 ? n(6) / 255 : 1,
    };
  }
  const m = v.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const [r, g, b, a] = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return { color: rgb(r / 255, g / 255, b / 255), alpha: Number.isFinite(a) ? a : 1 };
  }
  return { color: rgb(0, 0, 0), alpha: 1 };
}
