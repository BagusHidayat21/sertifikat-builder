import Form from "next/form";
import { ArrowUpRight, Search, ShieldCheck } from "lucide-react";

interface VerifyFormProps {
  labels: { label: string; placeholder: string; submit: string };
  /** What the visitor searched for last (on /search). */
  defaultValue?: string;
  /** Compact capsule variant without the outer label caption. */
  variant?: "default" | "compact";
}

/**
 * Certificate check for recipients and the public. A plain GET form to /search?q=…:
 * it works before JavaScript loads, and the search page does the rest.
 * Styled to match the Hero's elevated pure-white verification capsule.
 */
export function VerifyForm({ labels, defaultValue, variant = "default" }: VerifyFormProps) {
  return (
    <Form action="/search" className="w-full">
      <label
        htmlFor="verify-query"
        className={
          variant === "compact"
            ? "sr-only"
            : "mb-2.5 flex items-center gap-2 text-sm font-semibold text-ink"
        }
      >
        <ShieldCheck className="size-4 shrink-0 text-verified" aria-hidden="true" />
        {labels.label}
      </label>

      <div className="rounded-2xl border border-line bg-paper/95 p-1.5 shadow-[0_14px_34px_-18px_rgb(11_18_32/0.16),0_1px_3px_rgb(11_18_32/0.04)] transition-[border-color,box-shadow] focus-within:border-brand/60 focus-within:ring-4 focus-within:ring-brand/10">
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-3">
            <Search className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
            <input
              id="verify-query"
              name="q"
              type="search"
              defaultValue={defaultValue}
              required
              minLength={2}
              autoComplete="off"
              spellCheck={false}
              placeholder={labels.placeholder}
              className="h-10 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-soft/75 focus:outline-none sm:h-11 sm:text-[0.9375rem] [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-strong px-4 text-xs font-semibold text-brand-on shadow-[0_1px_2px_rgb(var(--c-brand-strong)/0.28)] transition-[background-color,transform] duration-150 hover:bg-brand-strong/90 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1 focus-visible:ring-offset-paper sm:h-11 sm:px-5 sm:text-sm"
          >
            {labels.submit}
            <ArrowUpRight className="size-3.5 sm:size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Form>
  );
}
