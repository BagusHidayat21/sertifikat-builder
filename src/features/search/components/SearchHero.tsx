import Form from "next/form";
import { Search, ShieldCheck } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";

/**
 * Top of /search: one large field, like a lookup desk. A plain GET form to /search?q=…, so it
 * works before JavaScript loads.
 */
export async function SearchHero({ defaultValue }: { defaultValue: string }) {
  const t = await getT();
  return (
    <div className="border-b border-line bg-surface">
      <Container className="py-14 text-center lg:py-20">
        <h1 className="mx-auto max-w-3xl font-display text-[clamp(2.1rem,1.5rem+2.2vw,3.25rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
          {t("searchPage.title")}
        </h1>
        <p className="mx-auto mt-4 max-w-[52ch] text-lg leading-relaxed text-ink-soft">
          {t("searchPage.lead")}
        </p>

        <Form action="/search" className="mx-auto mt-9 max-w-2xl text-left">
          <label htmlFor="search-query" className="sr-only">
            {t("searchPage.formLabel")}
          </label>
          {/* The frame shows focus for the whole field (ring), so the input itself needs no outline. */}
          <div className="flex items-center gap-2 rounded-2xl border border-line bg-paper p-2 pl-4 shadow-[0_1px_2px_rgb(14_42_71/0.06),0_12px_32px_-16px_rgb(14_42_71/0.25)] transition-colors focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
            <Search className="size-5 shrink-0 text-ink-soft" aria-hidden="true" />
            <input
              id="search-query"
              name="q"
              type="search"
              defaultValue={defaultValue}
              required
              minLength={2}
              autoComplete="off"
              spellCheck={false}
              placeholder={t("searchPage.placeholder")}
              aria-describedby="search-hint"
              className="h-12 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-soft/80 focus:outline-none sm:text-lg"
            />
            <button
              type="submit"
              className={buttonStyles({ size: "lg", className: "px-5 sm:px-7" })}
            >
              {t("landing.verify.submit")}
            </button>
          </div>
          <p id="search-hint" className="mt-3 text-center text-sm text-ink-soft">
            {t("searchPage.hint")}
          </p>
        </Form>

        <p className="mx-auto mt-8 max-w-[44ch] text-sm font-medium text-ink sm:max-w-none">
          <ShieldCheck
            className="mr-1.5 inline size-4 -translate-y-px align-middle text-verified"
            aria-hidden="true"
          />
          {t("searchPage.trust")}
        </p>
      </Container>
    </div>
  );
}
