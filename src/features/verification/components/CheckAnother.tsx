import { ShieldCheck } from "lucide-react";
import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { VerifyForm } from "@/features/marketing";

/** Compact bottom band of /verify: official host trust note + lookup capsule. */
export async function CheckAnother({ host }: { host: string }) {
  const t = await getT();
  return (
    <section aria-labelledby="check-another" className="border-t border-line bg-surface">
      <Container className="grid grid-cols-1 gap-6 py-10 lg:grid-cols-12 lg:items-center lg:gap-10">
        <div className="lg:col-span-6">
          <h2
            id="check-another"
            className="text-xl font-bold leading-snug tracking-[-0.025em] text-ink sm:text-2xl"
          >
            {t("checkPage.another.title")}
          </h2>
          <p className="mt-2 flex max-w-[52ch] items-start gap-2 text-sm leading-relaxed text-ink-soft">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-verified" aria-hidden="true" />
            <span>{t("checkPage.another.trust", { host })}</span>
          </p>
        </div>
        <div className="lg:col-span-6">
          <VerifyForm
            variant="compact"
            labels={{
              label: t("searchPage.formLabel"),
              placeholder: t("searchPage.placeholder"),
              submit: t("landing.verify.submit"),
            }}
          />
        </div>
      </Container>
    </section>
  );
}
