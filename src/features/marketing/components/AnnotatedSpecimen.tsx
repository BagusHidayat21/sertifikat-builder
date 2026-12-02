import { getT } from "@/contexts/language/server";
import { specimenRows } from "../content";
import { specimenLabels, specimenQrSvg } from "../specimen";
import { CertificateSpecimen } from "./landing/CertificateSpecimen";

/**
 * The example certificate with numbered pins on the certificate number (1) and the QR code (2).
 * Used by "where is the number?" guides; the legend next to it carries the text, so the drawing
 * itself is hidden from screen readers.
 */
export async function AnnotatedSpecimen() {
  const t = await getT();
  const row = specimenRows[0];
  return (
    <div aria-hidden="true">
      <CertificateSpecimen
        labels={specimenLabels(t)}
        name={row.name}
        number={row.number}
        qrSvg={await specimenQrSvg()}
        revision={0}
        callouts
      />
    </div>
  );
}
