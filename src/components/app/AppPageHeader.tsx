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
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <h1 className="text-balance break-words text-[1.75rem] font-bold leading-tight tracking-[-0.01em] text-ink sm:text-[2rem]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-[60ch] text-[0.9375rem] leading-relaxed text-ink-soft">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="grid w-full grid-cols-2 items-center gap-2 [&>*:last-child:nth-child(odd)]:col-span-2 sm:flex sm:w-auto sm:shrink-0 sm:flex-wrap">
          {actions}
        </div>
      )}
    </div>
  );
}
