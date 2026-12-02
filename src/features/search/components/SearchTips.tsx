import Link from "next/link";
import { getT } from "@/contexts/language/server";
import { searchTips } from "../content";

interface SearchTipsProps {
  /** Message above the tips, e.g. "No results for …". The tips alone when left out. */
  title?: string;
  description?: string;
}

/**
 * Empty states of /search: an optional message, then the ways a certificate can be found.
 */
export async function SearchTips({ title, description }: SearchTipsProps) {
  const t = await getT();
  return (
    <div className="max-w-3xl">
      {title && (
        <div className="mb-10">
          <h2 className="font-display text-2xl font-bold text-ink">{title}</h2>
          {description && (
            <p className="mt-2 max-w-[60ch] leading-relaxed text-ink-soft">{description}</p>
          )}
        </div>
      )}
      <h2 className="text-lg font-semibold text-ink">{t("searchPage.tips.heading")}</h2>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {searchTips.map((tip) => (
          <li key={tip.title} className="py-4 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-6">
            <p className="font-semibold text-ink">{t(tip.title)}</p>
            <p className="mt-1 leading-relaxed text-ink-soft sm:mt-0">{t(tip.text)}</p>
          </li>
        ))}
      </ul>
      <Link
        href="/faq#penerima"
        className="mt-6 inline-block font-semibold text-brand-strong underline-offset-4 hover:underline"
      >
        {t("searchPage.help")}
      </Link>
    </div>
  );
}
