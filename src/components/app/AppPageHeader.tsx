import type { ReactNode } from "react";

interface AppPageHeaderProps {
  title: string;
  description?: string;
  /** Buttons on the right (below the title on phones). */
  actions?: ReactNode;
}

/** The single h1 of an app page, a line about it, and its main actions. */
export function AppPageHeader({ title, description, actions }: AppPageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words text-[1.75rem] font-bold leading-tight tracking-[-0.01em] text-ink sm:text-[2rem]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-[60ch] text-[0.9375rem] leading-relaxed text-ink-soft">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex max-w-full flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>
      )}
    </div>
  );
}
