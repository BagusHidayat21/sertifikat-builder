import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface WindowProps {
  title: string;
  /** Something on the right of the title bar, e.g. a button. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A plain app window frame for the feature pictures: title bar, then content. Decorative. */
export function Window({ title, aside, children, className }: WindowProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_24px_48px_-24px_rgb(14_42_71/0.35)]",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-3 border-b border-line px-4 py-3">
        <span className="flex shrink-0 gap-1.5">
          <span className="size-2.5 rounded-full bg-line" />
          <span className="size-2.5 rounded-full bg-line" />
          <span className="size-2.5 rounded-full bg-line" />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{title}</span>
        {aside && <span className="ml-auto shrink-0">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

/** A filled button look inside a picture (not a real button). */
export function FakeButton({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-strong px-3 py-1.5 text-xs font-semibold text-brand-on [&_svg]:size-3.5">
      {children}
    </span>
  );
}
