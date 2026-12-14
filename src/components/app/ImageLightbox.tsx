"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Maximize, Minus, Plus, X } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";

export interface LightboxSide {
  label: string;
  src: string;
}

interface ImageLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  sides: LightboxSide[];
  initialSide?: number;
}

/** Zoom steps after "fit"; 1 = the picture's real pixels. */
const STEPS = [0.5, 0.75, 1, 1.5, 2, 3];

const tool =
  "grid size-9 place-items-center rounded-lg text-paper/80 transition-colors hover:bg-paper/10 hover:text-paper disabled:opacity-40";

/**
 * A picture shown as large as the screen allows, for checking details before acting on it:
 * fit or zoom (buttons, + − 0 keys), drag to move around, ← → for the other side, Esc to close.
 */
export function ImageLightbox({
  open,
  onOpenChange,
  title,
  sides,
  initialSide = 0,
}: ImageLightboxProps) {
  const { t } = useLanguage();
  const [active, setActive] = useState(initialSide);
  const [scale, setScale] = useState<number | null>(null); // null = fit to the screen
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [fitPercent, setFitPercent] = useState(100);
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const side = sides[active] ?? sides[0];

  // Start on the side the caller was showing each time it opens (state adjusted during render).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setActive(initialSide);
      setScale(null);
    }
  }

  function reset(next: boolean) {
    onOpenChange(next);
  }

  /** The scale "fit" currently shows, so zooming continues from what is on screen. */
  function fitScale(): number {
    const box = viewport.current;
    if (!box || !natural) return 1;
    return Math.min(
      (box.clientWidth - 48) / natural.width,
      (box.clientHeight - 48) / natural.height,
      1,
    );
  }
  function zoom(direction: 1 | -1) {
    const now = scale ?? fitScale();
    const next =
      direction > 0
        ? STEPS.find((s) => s > now + 0.01)
        : [...STEPS].reverse().find((s) => s < now - 0.01);
    if (next !== undefined) setScale(next);
  }
  function show(index: number) {
    setActive(index);
    setScale(null);
    setNatural(null);
    setFitPercent(100);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "+" || event.key === "=") zoom(1);
    else if (event.key === "-") zoom(-1);
    else if (event.key === "0") setScale(null);
    else if (sides.length > 1 && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      show((active + (event.key === "ArrowRight" ? 1 : sides.length - 1)) % sides.length);
    } else return;
    event.preventDefault();
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const box = viewport.current;
    if (!box || scale === null) return;
    drag.current = { x: event.clientX, y: event.clientY, left: box.scrollLeft, top: box.scrollTop };
    box.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const box = viewport.current;
    if (!box || !drag.current) return;
    box.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
    box.scrollTop = drag.current.top - (event.clientY - drag.current.y);
  }

  const percent = scale !== null ? Math.round(scale * 100) : fitPercent;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={reset}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-ink/90 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          onKeyDown={onKeyDown}
          className="fixed inset-0 z-[60] flex flex-col text-paper outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0"
        >
          <div className="flex shrink-0 flex-wrap items-center gap-2 px-3 py-2.5 sm:px-5">
            <DialogPrimitive.Title className="min-w-0 flex-1 truncate text-sm font-semibold">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              {t("app.lightbox.help")}
            </DialogPrimitive.Description>

            {sides.length > 1 && (
              <div
                role="group"
                aria-label={t("app.editor.preview.sides")}
                className="flex rounded-lg bg-paper/10 p-0.5"
              >
                {sides.map((item, index) => (
                  <button
                    key={item.src}
                    type="button"
                    aria-pressed={index === active}
                    onClick={() => show(index)}
                    className="h-8 rounded-md px-3 text-sm font-semibold text-paper/75 transition-colors hover:text-paper aria-pressed:bg-paper aria-pressed:text-ink"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-0.5 rounded-lg bg-paper/10 p-0.5">
              <button
                type="button"
                onClick={() => zoom(-1)}
                aria-label={t("app.lightbox.zoomOut")}
                className={tool}
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <span className="w-12 text-center text-sm tabular-nums" aria-live="polite">
                {percent}%
              </span>
              <button
                type="button"
                onClick={() => zoom(1)}
                aria-label={t("app.lightbox.zoomIn")}
                className={tool}
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setScale(scale === null ? 1 : null)}
                aria-label={t(scale === null ? "app.lightbox.actual" : "app.lightbox.fit")}
                title={t(scale === null ? "app.lightbox.actual" : "app.lightbox.fit")}
                className={tool}
              >
                <Maximize className="size-4" aria-hidden="true" />
              </button>
            </div>

            <DialogPrimitive.Close
              aria-label={t("common.close")}
              className={cn(tool, "bg-paper/10")}
            >
              <X className="size-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          <div
            ref={viewport}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onDoubleClick={() => setScale(scale === null ? 1 : null)}
            className={cn(
              "flex min-h-0 flex-1 overflow-auto",
              scale !== null && "cursor-grab active:cursor-grabbing",
            )}
          >
            {side && (
              // A plain img: its size follows the zoom in real pixels, which next/image cannot do.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={side.src}
                src={side.src}
                alt={`${title} (${side.label})`}
                draggable={false}
                onLoad={(e) => {
                  const width = e.currentTarget.naturalWidth;
                  const height = e.currentTarget.naturalHeight;
                  setNatural({ width, height });
                  const box = viewport.current;
                  if (box && width > 0 && height > 0) {
                    const fit = Math.min(
                      (box.clientWidth - 48) / width,
                      (box.clientHeight - 48) / height,
                      1,
                    );
                    setFitPercent(Math.round(fit * 100));
                  }
                }}
                style={
                  scale !== null && natural
                    ? { width: natural.width * scale, maxWidth: "none" }
                    : undefined
                }
                className={cn(
                  "m-auto select-none rounded-[3px] bg-paper shadow-[0_24px_64px_-24px_rgb(0_0_0/0.6)]",
                  scale === null &&
                    "max-h-[calc(100dvh-7.5rem)] max-w-[calc(100vw-2rem)] object-contain",
                )}
              />
            )}
          </div>
          <p className="shrink-0 pb-3 text-center text-xs text-paper/60">
            {t("app.lightbox.help")}
          </p>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
