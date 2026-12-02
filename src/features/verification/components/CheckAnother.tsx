import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { VerifyForm } from "@/features/marketing";

/** Bottom of the check page: where real check pages live, and a form to check another number. */
export async function CheckAnother({ host }: { host: string }) {
  const t = await getT();
  return (
    <section aria-labelledby="check-another" className="border-t border-line bg-surface">
      <Container className="grid gap-8 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-14 lg:py-16">
        <div>
          <h2 id="check-another" className="font-display text-2xl font-bold text-ink">
            {t("checkPage.another.title")}
          </h2>
          <p className="mt-3 max-w-[55ch] leading-relaxed text-ink-soft">
            {t("checkPage.another.trust", { host })}
          </p>
        </div>
        <VerifyForm
          labels={{
            label: t("searchPage.formLabel"),
            placeholder: t("searchPage.placeholder"),
            submit: t("landing.verify.submit"),
          }}
        />
      </Container>
    </section>
  );
}
