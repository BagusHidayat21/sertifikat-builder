import { getT } from "@/contexts/language/server";
import { specimenRows } from "../content";
import { specimenLabels, specimenQrSvg } from "../specimen";
import { CertificateSpecimen } from "./landing/CertificateSpecimen";

/**
 * The right half of the sign-in and sign-up pages (large screens only): the example certificate
 * from the home page, still, with one line on what Certify is for.
 */
export async function AuthShowcase() {
  const t = await getT();
  const row = specimenRows[0];

  return (
    <div className="hidden overflow-hidden border-l border-line bg-surface lg:flex lg:flex-col lg:justify-center lg:px-14 xl:px-20">
      <div className="mx-auto w-full max-w-lg">
        <div className="-rotate-1">
          <CertificateSpecimen
            labels={specimenLabels(t)}
            name={row.name}
            number={row.number}
            qrSvg={await specimenQrSvg()}
            revision={0}
          />
        </div>
        <p className="mt-12 max-w-md font-display text-2xl font-bold leading-snug text-ink">
          {t("authPage.aside.title")}
        </p>
        <p className="mt-3 max-w-md leading-relaxed text-ink-soft">{t("authPage.aside.body")}</p>
      </div>
    </div>
  );
}
