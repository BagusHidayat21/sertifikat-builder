import { ShieldCheck } from "lucide-react";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { SearchHeroForm } from "./SearchHeroForm";

/**
 * Top of /search: one large field, like a lookup desk. Uses debounced live search (no Enter
 * required) while keeping plain GET form submission to /search?q=….
 */
export async function SearchHero({ defaultValue }: { defaultValue: string }) {
  const t = await getT();
  return (
    <div className="border-b border-line bg-surface">
      <Container className="py-10 text-center lg:py-14">
        <h1 className="mx-auto max-w-3xl text-[clamp(2.1rem,1.5rem+2.2vw,3.25rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
          {t("searchPage.title")}
        </h1>
        <p className="mx-auto mt-4 max-w-[52ch] text-lg leading-relaxed text-ink-soft">
          {t("searchPage.lead")}
        </p>

        <SearchHeroForm
          defaultValue={defaultValue}
          labels={{
            formLabel: t("searchPage.formLabel"),
            placeholder: t("searchPage.placeholder"),
            submit: t("landing.verify.submit"),
            clear: t("app.list.clearSearch"),
            hint: t("searchPage.hint"),
          }}
        />

        <p className="mx-auto mt-6 max-w-[44ch] text-sm font-medium text-ink sm:max-w-none">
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
