import { describe, expect, it } from "vitest";
import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import type { TextLayer } from "./types";
import {
  SNAP_CENTER_THRESHOLD,
  buildDuplicateLayerId,
  centeredAnchorPercent,
  duplicateTextLayerConfig,
  snapToCanvasCenter,
  textLayerCenterOffsetXPercent,
} from "./align";

const baseLayer: TextLayer = {
  id: "title",
  x: 200,
  y: 100,
  xPercent: 0.25,
  yPercent: 0.2,
  fontSize: 32,
  color: "#111111",
  fontWeight: "bold",
  fontFamily: "Arial",
  textAlign: "center",
  maxWidth: 400,
  lineHeight: 1.2,
  visible: true,
  isDragging: true,
  isEditing: true,
  richText: [{ text: "Award", fontWeight: "bold" }],
};

describe("snapToCanvasCenter", () => {
  it("snaps point-anchored layers within threshold to 0.5", () => {
    const res = snapToCanvasCenter(0.505, 0.494);
    expect(res).toEqual({ xPercent: 0.5, yPercent: 0.5, snappedX: true, snappedY: true });
  });

  it("leaves layers outside threshold untouched", () => {
    const far = 0.5 + SNAP_CENTER_THRESHOLD + 0.02;
    const res = snapToCanvasCenter(far, 0.2);
    expect(res).toEqual({ xPercent: far, yPercent: 0.2, snappedX: false, snappedY: false });
  });

  it("snaps box-anchored layers (photo / QR) using their visual center", () => {
    // 20% wide box centered at 50% has left edge at 0.40
    const res = snapToCanvasCenter(0.404, 0.396, {
      centerOffsetXPercent: 0.1,
      centerOffsetYPercent: 0.1,
    });
    expect(res.snappedX).toBe(true);
    expect(res.snappedY).toBe(true);
    expect(res.xPercent).toBeCloseTo(0.4, 6);
    expect(res.yPercent).toBeCloseTo(0.4, 6);
  });

  it("bypasses snapping when disabled (Alt held)", () => {
    const res = snapToCanvasCenter(0.502, 0.499, { disabled: true });
    expect(res).toEqual({ xPercent: 0.502, yPercent: 0.499, snappedX: false, snappedY: false });
  });
});

describe("textLayerCenterOffsetXPercent & centeredAnchorPercent", () => {
  it("centers centered text at 0.5", () => {
    const offset = textLayerCenterOffsetXPercent({
      id: "name",
      textAlign: "center",
      maxWidth: 400,
    });
    expect(offset).toBe(0);
    expect(centeredAnchorPercent(offset)).toBe(0.5);
  });

  it("accounts for maxWidth on left- and right-aligned text layers", () => {
    const halfWidth = 400 / STANDARD_CANVAS_WIDTH / 2;
    const leftOffset = textLayerCenterOffsetXPercent({
      id: "subtitle",
      textAlign: "left",
      maxWidth: 400,
    });
    const rightOffset = textLayerCenterOffsetXPercent({
      id: "subtitle",
      textAlign: "right",
      maxWidth: 400,
    });
    expect(leftOffset).toBeCloseTo(halfWidth, 6);
    expect(rightOffset).toBeCloseTo(-halfWidth, 6);
    expect(centeredAnchorPercent(leftOffset)).toBeCloseTo(0.5 - halfWidth, 6);
    expect(centeredAnchorPercent(rightOffset)).toBeCloseTo(0.5 + halfWidth, 6);
  });
});

describe("buildDuplicateLayerId", () => {
  it("appends _copy and increments cleanly without chaining _copy_copy", () => {
    expect(buildDuplicateLayerId("title", ["title"])).toBe("title_copy");
    expect(buildDuplicateLayerId("title", ["title", "title_copy"])).toBe("title_copy_2");
    expect(buildDuplicateLayerId("title_copy", ["title", "title_copy", "title_copy_2"])).toBe(
      "title_copy_3",
    );
  });
});

describe("duplicateTextLayerConfig", () => {
  it("creates an offset clone with unique ID, deep-copied richText, and no transient flags", () => {
    const dup = duplicateTextLayerConfig(baseLayer, ["title"], { width: 1600, height: 1200 }, 24);
    expect(dup.id).toBe("title_copy");
    expect(dup.isDragging).toBeUndefined();
    expect(dup.isEditing).toBeUndefined();
    expect(dup.xPercent).toBeCloseTo(0.25 + 24 / STANDARD_CANVAS_WIDTH, 6);
    expect(dup.yPercent).toBeCloseTo(0.2 + 24 / STANDARD_CANVAS_HEIGHT, 6);
    expect(dup.x).toBe(Math.round((dup.xPercent ?? 0) * 1600));
    expect(dup.y).toBe(Math.round((dup.yPercent ?? 0) * 1200));
    expect(dup.richText).toEqual(baseLayer.richText);
    expect(dup.richText?.[0]).not.toBe(baseLayer.richText?.[0]);
  });

  it("clamps offset position inside the canvas bounds", () => {
    const edgeLayer: TextLayer = { ...baseLayer, xPercent: 0.99, yPercent: 0.99 };
    const dup = duplicateTextLayerConfig(edgeLayer, ["title"], null, 40);
    expect(dup.xPercent).toBe(1);
    expect(dup.yPercent).toBe(1);
  });
});
