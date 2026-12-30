"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

export interface UseCaseViewItem {
  id: string;
  number: string;
  title: string;
  body: string;
  orientation: "landscape" | "portrait";
  orientationLabel: string;
  image: string;
  imageAlt: string;
}

interface UseCasesViewProps {
  items: UseCaseViewItem[];
  tablistLabel: string;
  validLabel: string;
  filesLabel: string;
}

/**
 * Interactive Swiss editorial document gallery:
 * - Left: exposed 1px index of all 5 document types (all visible for scanning & SEO)
 * - Right: solid alabaster exhibition desk showing the real high-res dummy template
 */
export function UseCasesView({ items, tablistLabel, validLabel, filesLabel }: UseCasesViewProps) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const active = items.find((item) => item.id === activeId) ?? items[0];

  if (!active) return null;

  return (
    <div className="grid grid-cols-1 border-b border-line lg:grid-cols-12">
      {/* Left: Swiss Editorial Document Index */}
      <div
        role="tablist"
        aria-label={tablistLabel}
        aria-orientation="vertical"
        className="divide-y divide-line border-b border-line lg:col-span-5 lg:border-b-0 lg:border-r"
      >
        {items.map((item) => {
          const isActive = item.id === active.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(item.id)}
              className={cn(
                "relative flex w-full flex-col px-5 py-5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand sm:px-6 lg:py-6",
                "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:transition-colors",
                isActive
                  ? "bg-surface/80 before:bg-brand-strong"
                  : "bg-paper before:bg-transparent hover:bg-surface/45",
              )}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-baseline gap-3">
                  <span
                    className={cn(
                      "shrink-0 font-mono text-xs font-bold tabular-nums tracking-[0.08em]",
                      isActive ? "text-brand" : "text-ink-soft",
                    )}
                  >
                    {item.number}
                  </span>
                  <span className="truncate text-base font-semibold tracking-[-0.015em] text-ink sm:text-[1.0625rem]">
                    {item.title}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[0.6875rem] text-ink-soft">
                  {item.orientationLabel}
                </span>
              </div>
              <p className="mt-1.5 pl-7 text-sm leading-relaxed text-ink-soft">{item.body}</p>
            </button>
          );
        })}
      </div>

      {/* Right: Solid Exhibition Desk Stage */}
      <div
        role="tabpanel"
        aria-label={active.title}
        className="flex flex-col justify-between bg-surface p-6 sm:p-8 lg:col-span-7 lg:p-10"
      >
        <div className="flex items-center justify-between gap-3 font-mono text-xs text-ink-soft">
          <span className="truncate">
            <span className="font-bold text-ink">{active.number}</span> /{" "}
            {String(items.length).padStart(2, "0")} · {active.title}
          </span>
          <span className="shrink-0">{active.orientationLabel}</span>
        </div>

        <div className="my-6 flex min-h-[300px] items-center justify-center sm:min-h-[420px] lg:my-8">
          <div
            key={active.id}
            className={cn(
              "theme-light relative overflow-hidden rounded-[3px] bg-paper shadow-[0_24px_48px_-20px_rgb(11_18_32/0.22),0_2px_6px_rgb(11_18_32/0.06)] ring-1 ring-ink/10 motion-safe:duration-200 motion-safe:animate-in motion-safe:fade-in-0",
              active.orientation === "portrait" ? "w-full max-w-[310px]" : "w-full max-w-[540px]",
            )}
          >
            <Image
              src={active.image}
              alt={active.imageAlt}
              width={active.orientation === "portrait" ? 848 : 1200}
              height={active.orientation === "portrait" ? 1200 : 848}
              sizes={
                active.orientation === "portrait"
                  ? "(max-width: 640px) 80vw, 310px"
                  : "(max-width: 640px) 92vw, 540px"
              }
              priority={active.id === items[0]?.id}
              className="block h-auto w-full"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-line pt-4 font-mono text-xs text-ink-soft">
          <span className="inline-flex items-center gap-2 text-ink">
            <span className="size-1.5 rounded-full bg-verified" aria-hidden="true" />
            {validLabel}
          </span>
          <span>{filesLabel}</span>
        </div>
      </div>
    </div>
  );
}
