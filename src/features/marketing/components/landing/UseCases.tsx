import { Container } from "@/components/site/Container";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { useCases } from "../../content";
import { SectionHeading } from "./SectionHeading";

/** The kinds of documents organizations issue, each with a small sample sheet in its shape. */
export async function UseCases() {
  const t = await getT();

  return (
    <section aria-labelledby="uses-title" className="py-14 lg:py-20">
      <Container>
        <SectionHeading
          id="uses-title"
          title={t("landing.uses.title")}
          lead={t("landing.uses.lead")}
        />
        <ul className="mt-9 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
          {useCases.map((useCase) => (
            <li key={useCase.title} className="rounded-2xl border border-line bg-paper p-3">
              <div
                aria-hidden="true"
                className="grid h-32 place-items-center sm:h-40 rounded-xl bg-surface bg-[radial-gradient(rgb(var(--c-line))_1px,transparent_1px)] [background-size:16px_16px]"
              >
                <SampleSheet
                  title={t(useCase.sample)}
                  portrait={useCase.orientation === "portrait"}
                />
              </div>
              <div className="px-2 pb-2 pt-4">
                <h3 className="font-semibold text-ink">{t(useCase.title)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{t(useCase.body)}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** A tiny document: frame, title, a name line, text lines and a QR corner. Always paper-light. */
function SampleSheet({ title, portrait }: { title: string; portrait: boolean }) {
  return (
    <div
      className={cn(
        "theme-light relative flex flex-col items-center rounded-[4px] border border-line bg-paper px-3 text-center shadow-[0_10px_20px_-12px_rgb(14_42_71/0.4)]",
        portrait
          ? "h-[6.6rem] w-[4.7rem] pt-3 sm:h-[8.25rem] sm:w-24 sm:pt-4"
          : "h-[5.2rem] w-[7.3rem] justify-center sm:h-[6.4rem] sm:w-36",
      )}
    >
      <span className="absolute inset-1 rounded-[2px] border border-brand/30" />
      <span className="font-certificate text-[0.6rem] font-bold leading-tight text-ink">
        {title}
      </span>
      <span className="mt-2 h-1.5 w-2/3 rounded-full bg-brand/60" />
      <span className="mt-2 h-1 w-3/4 rounded-full bg-line" />
      <span className="mt-1 h-1 w-1/2 rounded-full bg-line" />
      {portrait && (
        <>
          <span className="mt-1 h-1 w-3/4 rounded-full bg-line" />
          <span className="mt-1 h-1 w-2/3 rounded-full bg-line" />
        </>
      )}
      <span className="absolute bottom-2.5 right-2.5 size-3.5 rounded-[2px] border-2 border-ink/80" />
    </div>
  );
}
