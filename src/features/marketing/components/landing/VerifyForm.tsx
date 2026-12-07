import Form from "next/form";
import { Search, ShieldCheck } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";

interface VerifyFormProps {
  labels: { label: string; placeholder: string; submit: string };
  /** What the visitor searched for last (on /search). */
  defaultValue?: string;
}

/**
 * Certificate check for recipients and the public. A plain GET form to /search?q=…:
 * it works before JavaScript loads, and the search page does the rest.
 */
export function VerifyForm({ labels, defaultValue }: VerifyFormProps) {
  return (
    <Form action="/search" className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <label
        htmlFor="verify-query"
        className="flex items-center gap-2 text-sm font-semibold text-ink"
      >
        <ShieldCheck className="size-4 text-verified" aria-hidden="true" />
        {labels.label}
      </label>
      <div className="mt-3 flex flex-col gap-2 min-[400px]:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            id="verify-query"
            name="q"
            type="search"
            defaultValue={defaultValue}
            required
            minLength={2}
            autoComplete="off"
            placeholder={labels.placeholder}
            className="h-11 w-full rounded-[10px] border border-line bg-paper pl-10 pr-3 text-[0.9375rem] text-ink placeholder:text-ink-soft/80 focus:border-brand"
          />
        </div>
        <button type="submit" className={buttonStyles({ size: "md" })}>
          {labels.submit}
        </button>
      </div>
    </Form>
  );
}
