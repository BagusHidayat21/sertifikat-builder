"use client";

import Image from "next/image";
import { proxiedTemplateAssetUrl } from "@/lib/render/utils/template-asset-url";
import type { Template } from "@/features/templates";

interface CanvasBackgroundProps {
  template: Template;
  templateImageUrl: string;
  configMode: "certificate" | "score";
  imagesLoaded: { certificate: boolean; score: boolean };
}

export function CanvasBackground({
  template,
  templateImageUrl,
  configMode,
  imagesLoaded,
}: CanvasBackgroundProps) {
  const isModeLoading =
    (configMode === "certificate" && !imagesLoaded.certificate) ||
    (configMode === "score" && !imagesLoaded.score);
  const needsFallbackImage =
    (configMode === "certificate" && !template.certificate_image_url) ||
    (configMode === "score" && !template.score_image_url);

  return (
    <div className="absolute inset-0" style={{ userSelect: "none", pointerEvents: "none" }}>
      {template.certificate_image_url && (
        <div
          className={`absolute inset-0 transition-opacity duration-300 ease-in-out ${
            configMode === "certificate" && imagesLoaded.certificate
              ? "opacity-100"
              : "opacity-0 pointer-events-none"
          }`}
        >
          <Image
            src={proxiedTemplateAssetUrl(template.certificate_image_url)}
            alt={`${template.name} - Certificate`}
            fill
            className="object-contain"
            style={{ userSelect: "none", pointerEvents: "none" }}
            unoptimized
            draggable={false}
            priority={configMode === "certificate"}
          />
        </div>
      )}
      {template.score_image_url && (
        <div
          className={`absolute inset-0 transition-opacity duration-300 ease-in-out ${
            configMode === "score" && imagesLoaded.score
              ? "opacity-100"
              : "opacity-0 pointer-events-none"
          }`}
        >
          <Image
            src={proxiedTemplateAssetUrl(template.score_image_url)}
            alt={`${template.name} - Score`}
            fill
            className="object-contain"
            style={{ userSelect: "none", pointerEvents: "none" }}
            unoptimized
            draggable={false}
            priority={configMode === "score"}
          />
        </div>
      )}
      {isModeLoading && (
        <div className="absolute inset-0 bg-surface flex items-center justify-center">
          <div className="animate-pulse text-ink-soft text-sm">Loading {configMode} image...</div>
        </div>
      )}
      {needsFallbackImage && (
        <div className="absolute inset-0">
          <Image
            src={proxiedTemplateAssetUrl(templateImageUrl)}
            alt={`${template.name} - ${configMode}`}
            fill
            className="object-contain"
            style={{ userSelect: "none", pointerEvents: "none" }}
            unoptimized
            draggable={false}
            priority
          />
        </div>
      )}
    </div>
  );
}
