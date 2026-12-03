import Link from "next/link";
import { BadgeCheck, MailCheck } from "lucide-react";
import { Container } from "@/components/site/Container";
import { SignUpButton } from "@/components/site/SignUpButton";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { specimenRows, useCases } from "../../content";
import { specimenLabels, specimenQrSvg } from "../../specimen";
import { SpecimenShowcase } from "./SpecimenShowcase";
import { StageNote } from "./StageNote";
import { VerifyForm } from "./VerifyForm";

/**
 * First screen: a centred promise for issuers, then the product on a stage (one design filled row
 * by row from the participant file), then a working certificate check for everyone else.
 */
export async function Hero() {
  const t = await getT();
  const qrSvg = await specimenQrSvg();

  return (
    <section aria-labelledby="hero-title" className="overflow-x-clip">
      <Container className="pt-14 text-center sm:pt-20 lg:pt-24">
        <h1
          id="hero-title"
          className="mx-auto max-w-[21ch] text-balance font-display text-[clamp(2.3rem,1.5rem+3vw,4rem)] font-bold leading-[1.05] tracking-[-0.025em] text-ink"
        >
          {t("landing.hero.title")}
        </h1>
        <p className="mx-auto mt-6 max-w-[54ch] text-pretty text-lg leading-relaxed text-ink-soft">
          {t("landing.hero.lead")}
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <SignUpButton />
          <Link href="/#cara-kerja" className={buttonStyles({ variant: "secondary", size: "lg" })}>
            {t("landing.hero.secondary")}
          </Link>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <span className="text-sm text-ink-soft">{t("landing.hero.usedFor")}</span>
          <ul className="flex flex-wrap justify-center gap-2">
            {useCases.map((useCase) => (
              <li
                key={useCase.title}
                className="rounded-full border border-line bg-paper px-3.5 py-1 text-sm font-medium text-ink"
              >
                {t(useCase.title)}
              </li>
            ))}
          </ul>
        </div>
      </Container>

      <Container className="mt-14 lg:mt-16">
        {/* The stage: a quiet panel with a dot grid, like a work surface. */}
        <div className="relative rounded-[28px] border border-line bg-surface bg-[radial-gradient(rgb(var(--c-line))_1px,transparent_1px)] px-5 pb-8 pt-10 [background-size:22px_22px] sm:px-10 lg:px-16 lg:pb-12 lg:pt-14">
          <div className="mx-auto max-w-3xl">
            <SpecimenShowcase
              rows={specimenRows}
              qrSvg={qrSvg}
              caption={t("landing.specimen.caption")}
              certificateLabels={specimenLabels(t)}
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
          </div>

          {/* What happens next to each certificate. Repeats the text above, so hidden from readers. */}
          <div aria-hidden="true" className="hidden lg:block">
            <StageNote
              icon={BadgeCheck}
              tone="verified"
              title={t("landing.stage.verified")}
              note={t("landing.stage.verifiedNote")}
              className="absolute right-6 top-16 xl:right-10"
            />
            <StageNote
              icon={MailCheck}
              tone="brand"
              title={t("landing.stage.sent")}
              className="absolute bottom-16 right-10 xl:right-16"
            />
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-xl pb-20 lg:pb-24">
          <VerifyForm
            labels={{
              label: t("landing.verify.label"),
              placeholder: t("landing.verify.placeholder"),
              submit: t("landing.verify.submit"),
            }}
          />
        </div>
      </Container>
    </section>
  );
}
