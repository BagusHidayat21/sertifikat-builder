/**
 * A canvas context that records text and rectangles instead of painting them.
 *
 * The PNG renderer's layout code (wrapping, alignment, micro-adjustments) runs unchanged against it,
 * so the PDF places every line exactly where the PNG does. Measuring still uses the real context,
 * and images (photo layers) are still painted on it so they can be added as one overlay.
 */

interface RecordedState {
  fill: string;
  alpha: number;
  /** False when a transform is active; such ops are drawn as images to stay correct. */
  identity: boolean;
}

export interface RecordedText extends RecordedState {
  kind: "text";
  text: string;
  x: number;
  y: number;
  font: string;
  align: CanvasTextAlign;
  baseline: CanvasTextBaseline;
}

export interface RecordedRect extends RecordedState {
  kind: "rect";
  x: number;
  y: number;
  width: number;
  height: number;
}

export type RecordedOp = RecordedText | RecordedRect;

export function createRecordingContext(target: CanvasRenderingContext2D) {
  const ops: RecordedOp[] = [];
  let imagesDrawn = 0;

  const state = (): RecordedState => ({
    fill: typeof target.fillStyle === "string" ? target.fillStyle : "#000000",
    alpha: target.globalAlpha,
    identity: target.getTransform().isIdentity,
  });

  const ctx = new Proxy(target, {
    get(t, prop) {
      if (prop === "fillText") {
        return (text: string, x: number, y: number) => {
          ops.push({
            kind: "text",
            text,
            x,
            y,
            font: t.font,
            align: t.textAlign,
            baseline: t.textBaseline,
            ...state(),
          });
        };
      }
      if (prop === "fillRect") {
        return (x: number, y: number, width: number, height: number) => {
          ops.push({ kind: "rect", x, y, width, height, ...state() });
        };
      }
      if (prop === "drawImage") {
        return (...args: unknown[]) => {
          imagesDrawn++;
          (t.drawImage as (...a: unknown[]) => void).apply(t, args);
        };
      }
      const value: unknown = Reflect.get(t, prop, t);
      return typeof value === "function" ? value.bind(t) : value;
    },
    set(t, prop, value) {
      return Reflect.set(t, prop, value, t);
    },
  });

  return { ctx, ops, imageCount: () => imagesDrawn };
}
