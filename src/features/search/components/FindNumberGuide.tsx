import { getT } from "@/contexts/language/server";
import { AnnotatedSpecimen } from "@/features/marketing";
import { otherWays, pinnedParts } from "../content";

/**
 * "Where is the number?": the example certificate with pins on the number and the QR code, and a
 * legend that uses the same numbers. Shown before the first search and after a miss.
 */
export async function FindNumberGuide() {
  const t = await getT();
  return (
    <section
      aria-labelledby="find-number"
      className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start"
    >
      <div>
        <h2
          id="find-number"
          className="font-display text-[1.75rem] font-bold leading-tight text-ink"
        >
          {t("searchPage.guide.title")}
        </h2>
        <p className="mt-3 max-w-[52ch] leading-relaxed text-ink-soft">
          {t("searchPage.guide.lead")}
        </p>
      </div>

      <div className="mx-auto w-full max-w-xl lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-2">
        <AnnotatedSpecimen />
      </div>

      <div className="lg:col-start-2">
        <ol className="space-y-5">
          {pinnedParts.map((part, index) => (
            <li key={part.title} className="flex gap-3.5">
              <span
                aria-hidden="true"
                className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-strong text-xs font-bold text-brand-on"
              >
                {index + 1}
              </span>
              <div>
                <p className="font-semibold text-ink">{t(part.title)}</p>
                <p className="mt-1 leading-relaxed text-ink-soft">{t(part.text)}</p>
              </div>
            </li>
          ))}
        </ol>

        <ul className="mt-7 space-y-5 border-t border-line pt-7">
          {otherWays.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3.5">
              <Icon className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden="true" />
              <div>
                <p className="font-semibold text-ink">{t(title)}</p>
                <p className="mt-1 leading-relaxed text-ink-soft">{t(text)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
