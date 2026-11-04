"use client";
import Image from "next/image";
import { ImageOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/contexts/language";
import type { ImageSizeState } from "./useImageSize";

interface ViewerStageProps {
  label: string;
  src: string | null;
  size: ImageSizeState;
  scale: number;
  overlaySrc?: string | null;
  /** Message for a side that is expected but does not exist yet. */
  missingMessage?: string;
  onRetry: () => void;
  /** Size used for placeholders while the real size is unknown. */
  placeholder: { width: number; height: number };
}

/**
 * One side of a certificate at its natural pixel size, scaled with a CSS transform so the layout
 * never reflows while zooming. The wrapper takes the scaled size, so scrolling stays correct.
 */
export function ViewerStage({
  label,
  src,
  size,
  scale,
  overlaySrc,
  missingMessage,
  onRetry,
  placeholder,
}: ViewerStageProps) {
  const { t } = useLanguage();

  if (size.status === "ready" && src) {
    return (
      <figure
        className="m-0 shrink-0 animate-in fade-in duration-200 motion-reduce:animate-none"
        aria-label={label}
      >
        <div
          className="relative overflow-hidden rounded-md border border-border bg-white shadow-md"
          style={{ width: size.width * scale, height: size.height * scale }}
        >
          <div
            className="absolute left-0 top-0"
            style={{
              width: size.width,
              height: size.height,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            <Image
              src={src}
              alt={label}
              fill
              sizes={`${size.width}px`}
              unoptimized
              draggable={false}
              className="select-none object-contain"
            />
            {overlaySrc && (
              <Image
                src={overlaySrc}
                alt={t("certificates.viewer.expired")}
                fill
                sizes={`${size.width}px`}
                unoptimized
                className="pointer-events-none object-contain"
              />
            )}
          </div>
        </div>
      </figure>
    );
  }

  const box = {
    width: placeholder.width * scale,
    height: placeholder.height * scale,
  };

  if (size.status === "loading") {
    return (
      <div role="status" aria-label={label} className="shrink-0" style={box}>
        <Skeleton className="h-full w-full rounded-md" />
      </div>
    );
  }

  const isError = size.status === "error";
  const message = isError
    ? t("certificates.viewer.imageError")
    : (missingMessage ?? t("certificates.viewer.noImage"));
  return (
    <div
      role={isError ? "alert" : "status"}
      className="flex shrink-0 flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border bg-muted/40 p-4 text-center text-sm text-muted-foreground"
      style={{ ...box, minWidth: 220, minHeight: 140 }}
    >
      <ImageOff className="size-8" aria-hidden="true" />
      <p>{message}</p>
      {isError && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw aria-hidden="true" />
          {t("certificates.viewer.retry")}
        </Button>
      )}
    </div>
  );
}
