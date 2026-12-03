import QRCode from "qrcode";
import type { Translate } from "@/contexts/language/config";
import { getSiteUrl } from "@/lib/utils/site-url";
import type { SpecimenLabels } from "./components/landing/CertificateSpecimen";

/**
 * Data for the example certificate (hero, sign-in pages). Server only: QR codes are drawn here so
 * the browser receives finished SVG.
 */

/** The QR on the example opens the real search page, like a printed certificate would. */
export function specimenQrSvg(): Promise<string> {
  return QRCode.toString(`${getSiteUrl()}/search`, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0E2A47", light: "#0000" },
  });
}

export function specimenLabels(t: Translate): SpecimenLabels {
  return {
    issuer: t("landing.specimen.issuer"),
    title: t("landing.specimen.title"),
    awardedTo: t("landing.specimen.awardedTo"),
    reason: t("landing.specimen.reason"),
    signatory: t("landing.specimen.signatory"),
    signatoryName: t("landing.specimen.signatoryName"),
    place: t("landing.specimen.place"),
    number: t("landing.specimen.number"),
    scan: t("landing.specimen.scan"),
  };
}
