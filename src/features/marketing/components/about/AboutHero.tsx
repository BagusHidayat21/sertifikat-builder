import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Container } from "@/components/site/Container";
import { SignUpButton } from "@/components/site/SignUpButton";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { specimenRows } from "../../content";
import { specimenLabels, specimenQrSvg } from "../../specimen";
import { CertificateSpecimen } from "../landing/CertificateSpecimen";
import { StageNote } from "../landing/StageNote";

/** Top of /about: what Certify believes, next to a certificate that carries its own proof. */
export async function AboutHero() {
  const t = await getT();
  const qrSvg = await specimenQrSvg();
  const row = specimenRows[2];

  return (
    <section
      aria-labelledby="about-title"
      className="overflow-x-clip border-b border-line bg-surface"
    >
      <Container className="grid items-center gap-14 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16 lg:py-24">
        <div>
          <h1
            id="about-title"
            className="max-w-[19ch] text-balance font-display text-[clamp(2.2rem,1.5rem+2.4vw,3.4rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink"
          >
            {t("aboutPage.hero.title")}
          </h1>
          <p className="mt-6 max-w-[54ch] text-lg leading-relaxed text-ink-soft">
            {t("aboutPage.lead")}
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <SignUpButton />
            <Link href="/search" className={buttonStyles({ variant: "secondary", size: "lg" })}>
              {t("site.nav.verify")}
            </Link>
          </div>
        </div>

        <div aria-hidden="true" className="relative mx-auto w-full max-w-xl pb-10 lg:max-w-none">
          <div className="rotate-[-1.5deg]">
            <CertificateSpecimen
              labels={specimenLabels(t)}
              name={row.name}
              number={row.number}
              qrSvg={qrSvg}
              revision={0}
            />
          </div>
          <StageNote
            icon={BadgeCheck}
            tone="verified"
            title={t("landing.stage.verified")}
            note={t("landing.stage.verifiedNote")}
            className="absolute -bottom-1 left-4 sm:left-8"
          />
        </div>
      </Container>
    </section>
  );
}
