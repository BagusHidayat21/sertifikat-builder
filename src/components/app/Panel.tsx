import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelProps {
  /** Id of the heading, used by aria-labelledby. */
  id: string;
  title: string;
  /** A short line under the title. */
  description?: ReactNode;
  /** A link or button at the right of the header. */
  action?: ReactNode;
  /** Remove the padding of the body, for lists that run edge to edge. */
  flush?: boolean;
  className?: string;
  children: ReactNode;
}

/** A white sheet on the app's work area: a header (h2, line, action) above its content. */
export function Panel({
  id,
  title,
  description,
  action,
  flush = false,
  className,
  children,
}: PanelProps) {
  return (
    <section
      aria-labelledby={id}
      className={cn("flex flex-col rounded-2xl border border-line bg-paper", className)}
    >
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-3.5 pb-1 pt-3.5 sm:px-4">
        <div className="min-w-0">
          <h2 id={id} className="text-[0.9375rem] font-semibold text-ink">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-ink-soft">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      <div className={cn("min-w-0 flex-1", flush ? "pt-2.5" : "px-3.5 pb-4 pt-2.5 sm:px-4")}>
        {children}
      </div>
    </section>
  );
}

/** "View all" style link in a panel header. */
export const panelLinkClass =
  "inline-flex items-center gap-1 rounded-md text-sm font-semibold text-brand-strong transition-colors hover:text-ink [&_svg]:size-4";
