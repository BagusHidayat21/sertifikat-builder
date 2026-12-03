import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  body?: string;
  /** One button or link. */
  action?: ReactNode;
}

/** An empty list: icon, one sentence, one action (DESIGN_SYSTEM §10). */
export function EmptyState({ icon: Icon, title, body, action }: EmptyStateProps) {
  return (
    <div className="m-5 flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-10 text-center">
      <span
        aria-hidden="true"
        className="grid size-11 place-items-center rounded-xl bg-brand/10 text-brand-strong"
      >
        <Icon className="size-5" />
      </span>
      <p className="mt-3 font-semibold text-ink">{title}</p>
      {body && <p className="mt-1 max-w-[46ch] text-sm leading-relaxed text-ink-soft">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
