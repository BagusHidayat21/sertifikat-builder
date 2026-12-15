import { z } from "zod";
import type { TemplateLayoutConfig } from "@/types/template-layout";

const textLayerSchema = z
  .object({
    id: z.string().min(1),
    fontSize: z.number().positive(),
  })
  .passthrough();

const sideSchema = z
  .object({
    textLayers: z.array(textLayerSchema),
    photoLayers: z.array(z.record(z.string(), z.unknown())).optional(),
    qrLayers: z.array(z.record(z.string(), z.unknown())).optional(),
    lineLayers: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .passthrough();

const layoutSchema = z
  .object({
    certificate: sideSchema.refine((side) => side.textLayers.length > 0),
    score: sideSchema.optional(),
  })
  .passthrough();

export type ParseLayoutJsonResult =
  | { ok: true; layout: TemplateLayoutConfig }
  | { ok: false; error: "invalidJson" | "invalidLayout" };

/**
 * Parses and validates an exported `layout_config.json` string so invalid files never corrupt
 * the template editor state.
 */
export function parseLayoutJson(raw: string): ParseLayoutJsonResult {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return { ok: false, error: "invalidJson" };
  }

  const result = layoutSchema.safeParse(parsedJson);
  if (!result.success) {
    return { ok: false, error: "invalidLayout" };
  }

  return { ok: true, layout: result.data as unknown as TemplateLayoutConfig };
}

export function layoutJsonFileName(templateName: string): string {
  const safe = templateName
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 60);
  return `${safe || "template"}-layout.json`;
}
