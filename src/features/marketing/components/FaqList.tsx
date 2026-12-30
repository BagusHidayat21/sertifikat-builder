import { Plus } from "lucide-react";

/**
 * Smooth open and close for <details>, in browsers that support `::details-content` and
 * `interpolate-size` (Chrome/Edge 131+, Safari 18.4+). Other browsers open it instantly.
 */
const SMOOTH_DETAILS = [
  "[interpolate-size:allow-keywords]",
  "[&::details-content]:h-0 [&::details-content]:overflow-hidden [&::details-content]:opacity-0",
  "[&::details-content]:[transition:height_240ms_ease-out,opacity_240ms_ease-out,content-visibility_240ms_allow-discrete]",
  "[&[open]::details-content]:h-auto [&[open]::details-content]:opacity-100",
  "motion-reduce:[&::details-content]:transition-none",
].join(" ");

export interface FaqListItem {
  question: string;
  answer: string;
}

/**
 * Swiss editorial indexed FAQ ledger built on native <details>/<summary>:
 * - Works without JavaScript and with full keyboard navigation
 * - Exposed 1px hairlines, monospace indices (01, 02, ...), and a 3px Cobalt left rail when open
 * - Zero gradients or card clutter, matching UseCasesView and Hero
 */
export function FaqList({ items, open = false }: { items: FaqListItem[]; open?: boolean }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((item, index) => (
        <details
          key={item.question}
          open={open}
          className={`group relative transition-colors duration-150 before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-transparent before:transition-colors hover:bg-surface/45 open:bg-surface/70 open:before:bg-brand-strong ${SMOOTH_DETAILS}`}
        >
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand sm:px-5 sm:py-5 [&::-webkit-details-marker]:hidden">
            <span className="flex min-w-0 items-baseline gap-3.5 sm:gap-4">
              <span
                aria-hidden="true"
                className="w-5 shrink-0 font-mono text-xs font-bold tabular-nums tracking-[0.08em] text-ink-soft transition-colors group-open:text-brand"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="text-[0.9375rem] font-semibold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-brand-strong group-open:text-ink sm:text-base">
                {item.question}
              </span>
            </span>

            <span
              aria-hidden="true"
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-line bg-paper text-ink-soft transition-colors group-hover:border-brand/40 group-hover:text-brand-strong group-open:border-brand/30 group-open:bg-brand/10 group-open:text-brand"
            >
              <Plus className="size-3.5 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" />
            </span>
          </summary>

          <p className="max-w-[66ch] pb-5 pl-[3.125rem] pr-12 text-sm leading-relaxed text-ink-soft sm:pb-6 sm:pl-[3.5rem] sm:pr-14 sm:text-[0.9375rem]">
            {item.answer}
          </p>
        </details>
      ))}
    </div>
  );
}
