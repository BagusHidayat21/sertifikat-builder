import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import type { TextLayer } from "./types";

/** Fractional distance from the canvas midpoint within which a dragged layer snaps to center. */
export const SNAP_CENTER_THRESHOLD = 0.01;

export interface SnapResult {
  xPercent: number;
  yPercent: number;
  snappedX: boolean;
  snappedY: boolean;
}

export interface SnapOptions {
  /** Signed fractional X offset from `xPercent` to the layer's visual horizontal center. */
  centerOffsetXPercent?: number;
  /** Signed fractional Y offset from `yPercent` to the layer's visual vertical center. */
  centerOffsetYPercent?: number;
  threshold?: number;
  disabled?: boolean;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Signed X offset (as a fraction of canvas width) from a text layer's anchor `xPercent`
 * to its visual center, matching how `CanvasEditor` positions text layers.
 */
export function textLayerCenterOffsetXPercent(
  layer: Pick<TextLayer, "id" | "textAlign" | "maxWidth">,
): number {
  const isSpecial = layer.id === "certificate_no" || layer.id === "issue_date";
  if (!layer.maxWidth || layer.maxWidth <= 0) return 0;
  const halfWidthFraction = layer.maxWidth / STANDARD_CANVAS_WIDTH / 2;
  if (!isSpecial && layer.textAlign === "center") return 0;
  if (!isSpecial && layer.textAlign === "right") return -halfWidthFraction;
  return halfWidthFraction;
}

/**
 * Snap a layer's normalized `(xPercent, yPercent)` position so its visual center aligns with
 * the horizontal and/or vertical midpoint (`0.5`) of the canvas when within `threshold`.
 */
export function snapToCanvasCenter(
  xPercent: number,
  yPercent: number,
  options: SnapOptions = {},
): SnapResult {
  const {
    centerOffsetXPercent = 0,
    centerOffsetYPercent = 0,
    threshold = SNAP_CENTER_THRESHOLD,
    disabled = false,
  } = options;

  if (disabled) {
    return { xPercent, yPercent, snappedX: false, snappedY: false };
  }

  const visualCenterX = xPercent + centerOffsetXPercent;
  const visualCenterY = yPercent + centerOffsetYPercent;

  const snappedX = Math.abs(visualCenterX - 0.5) <= threshold;
  const snappedY = Math.abs(visualCenterY - 0.5) <= threshold;

  return {
    xPercent: snappedX ? clamp01(0.5 - centerOffsetXPercent) : xPercent,
    yPercent: snappedY ? clamp01(0.5 - centerOffsetYPercent) : yPercent,
    snappedX,
    snappedY,
  };
}

/** Compute the anchor `xPercent` or `yPercent` that centers a layer on the canvas. */
export function centeredAnchorPercent(centerOffsetPercent = 0): number {
  return clamp01(0.5 - centerOffsetPercent);
}

/**
 * Produce a unique copy ID (`foo` -> `foo_copy`, `foo_copy` -> `foo_copy_2`, ...).
 */
export function buildDuplicateLayerId(baseId: string, existingIds: Iterable<string>): string {
  const taken = new Set(existingIds);
  const root = baseId.replace(/_copy(?:_\d+)?$/, "");
  const first = `${root}_copy`;
  if (!taken.has(first)) return first;
  let index = 2;
  while (taken.has(`${first}_${index}`)) {
    index += 1;
  }
  return `${first}_${index}`;
}

/**
 * Clone a text layer with a unique ID, deep-copied richText spans, stripped transient drag flags,
 * and a small position offset so the duplicate is immediately visible on the canvas.
 */
export function duplicateTextLayerConfig(
  layer: TextLayer,
  existingIds: Iterable<string>,
  dims: { width: number; height: number } | null,
  offsetPx = 24,
): TextLayer {
  const tw = dims?.width || STANDARD_CANVAS_WIDTH;
  const th = dims?.height || STANDARD_CANVAS_HEIGHT;

  const baseXPercent =
    layer.xPercent !== undefined && layer.xPercent !== null
      ? layer.xPercent
      : (layer.x || 0) / STANDARD_CANVAS_WIDTH;
  const baseYPercent =
    layer.yPercent !== undefined && layer.yPercent !== null
      ? layer.yPercent
      : (layer.y || 0) / STANDARD_CANVAS_HEIGHT;

  const nextXPercent = clamp01(baseXPercent + offsetPx / STANDARD_CANVAS_WIDTH);
  const nextYPercent = clamp01(baseYPercent + offsetPx / STANDARD_CANVAS_HEIGHT);

  const copy: TextLayer = {
    ...layer,
    id: buildDuplicateLayerId(layer.id, existingIds),
    xPercent: nextXPercent,
    yPercent: nextYPercent,
    x: Math.round(nextXPercent * tw),
    y: Math.round(nextYPercent * th),
    visible: true,
    ...(layer.richText ? { richText: layer.richText.map((span) => ({ ...span })) } : {}),
  };
  delete copy.isDragging;
  delete copy.isEditing;
  return copy;
}
