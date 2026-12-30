import type { ReactNode } from "react";

interface AppPageHeaderProps {
  title: string;
  description?: string;
  /** Full-width balanced action bar on mobile, compact right-aligned buttons on sm+. */
  actions?: ReactNode;
}

/** The single h1 of an app page, a line about it, and its main actions. */
export function AppPageHeader({ title, description, actions }: AppPageHeaderProps) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <h1 className="text-balance break-words text-[1.375rem] font-bold leading-tight tracking-[-0.015em] text-ink sm:text-[1.75rem]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-[64ch] text-sm leading-relaxed text-ink-soft">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex w-full flex-wrap items-center gap-2 [&>*]:flex-1 [&>*]:justify-center sm:ml-auto sm:w-auto sm:shrink-0 sm:justify-end sm:[&>*]:flex-none">
          {actions}
        </div>
      )}
    </div>
  );
}
