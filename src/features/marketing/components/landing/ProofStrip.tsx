import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { proofPoints } from "../../content";

/** A row of plain facts true of every certificate. No invented numbers or logos. */
export async function ProofStrip() {
  const t = await getT();

  return (
    <section aria-labelledby="proof-title" className="border-y border-line">
      <Container>
        <h2 id="proof-title" className="sr-only">
          {t("landing.proof.label")}
        </h2>
        <ul className="grid grid-cols-2 lg:grid-cols-4">
          {proofPoints.map(({ icon: Icon, text }, index) => (
            <li
              key={text}
              className={`flex items-center gap-3 py-6 text-sm font-semibold text-ink sm:text-base lg:justify-center lg:py-8 ${
                index % 2 === 1 ? "pl-4 sm:pl-8 lg:pl-0" : ""
              } ${index > 1 ? "border-t border-line lg:border-t-0" : ""} ${
                index > 0 ? "lg:border-l lg:border-line" : ""
              }`}
            >
              <Icon className="size-5 shrink-0 text-brand-strong" aria-hidden="true" />
              {t(text)}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
