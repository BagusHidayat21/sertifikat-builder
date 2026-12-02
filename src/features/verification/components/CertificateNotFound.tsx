import Link from "next/link";
import { Container } from "@/components/site/Container";
import { PageHeader } from "@/components/site/PageHeader";
import { getT } from "@/contexts/language/server";
import { VerifyForm } from "@/features/marketing";

/** /cek/... for a number that is not (publicly) registered: say so plainly and offer a new search. */
export async function CertificateNotFound() {
  const t = await getT();
  return (
    <>
      <PageHeader title={t("checkPage.notFound.title")} lead={t("checkPage.notFound.lead")}>
        <div className="mt-8 max-w-lg">
          <VerifyForm
            labels={{
              label: t("landing.verify.label"),
              placeholder: t("landing.verify.placeholder"),
              submit: t("landing.verify.submit"),
            }}
          />
        </div>
      </PageHeader>
      <Container className="py-12">
        <Link
          href="/faq#penerima"
          className="font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          {t("checkPage.notFound.help")}
        </Link>
      </Container>
    </>
  );
}
