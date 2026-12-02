import Link from "next/link";
import QRCode from "qrcode";
import { Container } from "@/components/site/Container";
import { SignUpButton } from "@/components/site/SignUpButton";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { getSiteUrl } from "@/lib/utils/site-url";
import { specimenRows } from "../../content";
import { SpecimenShowcase } from "./SpecimenShowcase";
import { VerifyForm } from "./VerifyForm";

/** First screen: what Certify does for issuers, plus a working certificate check for everyone. */
export async function Hero() {
  const t = await getT();
  // The QR on the example certificate opens the real search page, like a printed one would.
  const qrSvg = await QRCode.toString(`${getSiteUrl()}/search`, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0E2A47", light: "#0000" },
  });

  return (
    <section aria-labelledby="hero-title" className="overflow-x-clip">
      <Container className="grid items-center gap-14 pb-20 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-16 lg:pb-28 lg:pt-20">
        <div>
          <h1
            id="hero-title"
            className="max-w-[18ch] font-display text-[clamp(2.4rem,1.6rem+2.6vw,3.6rem)] font-bold leading-[1.06] tracking-[-0.02em] text-ink"
          >
            {t("landing.hero.title")}
          </h1>
          <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-ink-soft">
            {t("landing.hero.lead")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <SignUpButton />
            <Link
              href="/#cara-kerja"
              className={buttonStyles({ variant: "secondary", size: "lg" })}
            >
              {t("landing.hero.secondary")}
            </Link>
          </div>
          <div className="mt-12 max-w-lg">
            <VerifyForm
              labels={{
                label: t("landing.verify.label"),
                placeholder: t("landing.verify.placeholder"),
                submit: t("landing.verify.submit"),
              }}
            />
          </div>
        </div>

        <SpecimenShowcase
          rows={specimenRows}
          qrSvg={qrSvg}
          caption={t("landing.specimen.caption")}
          certificateLabels={{
            issuer: t("landing.specimen.issuer"),
            title: t("landing.specimen.title"),
            awardedTo: t("landing.specimen.awardedTo"),
            reason: t("landing.specimen.reason"),
            signatory: t("landing.specimen.signatory"),
            number: t("landing.specimen.number"),
            scan: t("landing.specimen.scan"),
          }}
          controlLabels={{
            pause: t("landing.specimen.pause"),
            play: t("landing.specimen.play"),
          }}
          sheetLabels={{
            file: t("landing.specimen.file"),
            name: t("landing.specimen.columnName"),
            email: t("landing.specimen.columnEmail"),
          }}
        />
      </Container>
    </section>
  );
}
