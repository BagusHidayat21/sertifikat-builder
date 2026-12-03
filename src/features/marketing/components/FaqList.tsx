import { Plus } from "lucide-react";

/**
 * Smooth open and close for <details>, in browsers that support `::details-content` and
 * `interpolate-size` (Chrome/Edge 131+, Safari 18.4+). Other browsers open it instantly.
 */
const SMOOTH_DETAILS = [
  "[interpolate-size:allow-keywords]",
  "[&::details-content]:h-0 [&::details-content]:overflow-hidden [&::details-content]:opacity-0",
  "[&::details-content]:[transition:height_250ms_ease-out,opacity_250ms_ease-out,content-visibility_250ms_allow-discrete]",
  "[&[open]::details-content]:h-auto [&[open]::details-content]:opacity-100",
  "motion-reduce:[&::details-content]:transition-none",
].join(" ");

export interface FaqListItem {
  question: string;
  answer: string;
}

/**
 * Questions that open on click. Native <details>: works without JavaScript and with the keyboard.
 * `open` starts every question opened (search results).
 */
export function FaqList({ items, open = false }: { items: FaqListItem[]; open?: boolean }) {
  return (
    <div className="border-t border-line">
      {items.map((item) => (
        <details
          key={item.question}
          open={open}
          className={`group border-b border-line ${SMOOTH_DETAILS}`}
        >
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-left font-semibold text-ink transition-colors hover:text-brand-strong [&::-webkit-details-marker]:hidden">
            {item.question}
            <Plus
              className="mt-0.5 size-5 shrink-0 text-ink-soft transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </summary>
          <p className="max-w-[62ch] pb-6 leading-relaxed text-ink-soft">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
