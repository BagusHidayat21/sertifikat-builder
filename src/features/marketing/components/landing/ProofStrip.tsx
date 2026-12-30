import type { CSSProperties } from "react";
import { Container } from "@/components/site/Container";
import { getLanguage, getT } from "@/contexts/language/server";

/**
 * Editorial dual-ribbon infinite marquee docked at the bottom of the Hero first screen:
 * - Ribbon 1: Bold running text of core Certivo guarantees (left scroll, pause on hover)
 * - Ribbon 2: Understated counter-scrolling institutional stream (right scroll, pause on hover)
 * - Uses pure CSS `mask-image` edge fades & `aria-hidden` duplicate track.
 */
export async function ProofStrip() {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const isId = language === "id";

  const guaranteeItems = [
    t("landing.proof.qr"),
    t("landing.proof.files"),
    t("landing.proof.languages"),
    isId ? "Tanpa watermark" : "Zero watermark",
    isId ? "Kirim massal via CSV" : "Bulk CSV delivery",
  ];

  const issuerSectors = isId
    ? [
        "Universitas & Program Studi",
        "Lembaga Pelatihan & LPK",
        "SMK & Kelas Industri",
        "Bootcamp & Akademi Tech",
        "Event, Seminar & Webinar",
        "HR & L&D Korporat",
        "Komunitas & Organisasi",
      ]
    : [
        "Universities & Faculties",
        "Accredited Training Centers",
        "Vocational & Industry Schools",
        "Tech Bootcamps & Academies",
        "Conferences & Webinars",
        "Corporate HR & L&D Teams",
        "Communities & Associations",
      ];

  return (
    <div
      role="region"
      aria-label={t("landing.proof.label")}
      className="border-y border-line/85 bg-paper/90 backdrop-blur-sm"
    >
      {/* Ribbon 1: Bold Editorial Running Text — Core Certificate Guarantees */}
      <div className="py-3.5 sm:py-4">
        <div className="certivo-marquee">
          <div
            className="certivo-marquee-track"
            data-direction="left"
            style={{ "--marquee-duration": "34s" } as CSSProperties}
          >
            <ul className="certivo-marquee-group">
              {guaranteeItems.map((label, idx) => (
                <li
                  key={label}
                  className="flex shrink-0 items-center gap-6 pr-6 sm:gap-8 sm:pr-8"
                >
                  <span className="whitespace-nowrap text-[0.9375rem] font-semibold tracking-[-0.02em] text-ink sm:text-base lg:text-[1.0625rem]">
                    {label}
                  </span>
                  <span
                    aria-hidden="true"
                    className={
                      idx % 2 === 0
                        ? "size-1.5 shrink-0 rounded-full bg-brand"
                        : "size-1.5 shrink-0 rounded-full bg-verified"
                    }
                  />
                </li>
              ))}
            </ul>

            <ul className="certivo-marquee-group" aria-hidden="true">
              {guaranteeItems.map((label, idx) => (
                <li
                  key={`dup-${label}`}
                  className="flex shrink-0 items-center gap-6 pr-6 sm:gap-8 sm:pr-8"
                >
                  <span className="whitespace-nowrap text-[0.9375rem] font-semibold tracking-[-0.02em] text-ink sm:text-base lg:text-[1.0625rem]">
                    {label}
                  </span>
                  <span
                    className={
                      idx % 2 === 0
                        ? "size-1.5 shrink-0 rounded-full bg-brand"
                        : "size-1.5 shrink-0 rounded-full bg-verified"
                    }
                  />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Ribbon 2: Understated Counter-Scrolling Institutional Ecosystem Bar */}
      <div className="border-t border-line/70 bg-surface/65 py-2.5">
        <Container className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
          <p className="shrink-0 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-soft">
            {isId ? "Dirancang untuk" : "Built for"}
          </p>

          <div className="certivo-marquee min-w-0 flex-1">
            <div
              className="certivo-marquee-track"
              data-direction="right"
              style={{ "--marquee-duration": "46s" } as CSSProperties}
            >
              <ul className="certivo-marquee-group">
                {issuerSectors.map((sector) => (
                  <li
                    key={sector}
                    className="flex shrink-0 items-center gap-5 pr-5 text-xs font-medium text-ink-soft sm:gap-6 sm:pr-6 sm:text-[0.8125rem]"
                  >
                    <span className="whitespace-nowrap transition-colors duration-200 hover:text-ink">
                      {sector}
                    </span>
                    <span aria-hidden="true" className="text-line">
                      /
                    </span>
                  </li>
                ))}
              </ul>

              <ul className="certivo-marquee-group" aria-hidden="true">
                {issuerSectors.map((sector) => (
                  <li
                    key={`dup-${sector}`}
                    className="flex shrink-0 items-center gap-5 pr-5 text-xs font-medium text-ink-soft sm:gap-6 sm:pr-6 sm:text-[0.8125rem]"
                  >
                    <span className="whitespace-nowrap transition-colors duration-200 hover:text-ink">
                      {sector}
                    </span>
                    <span className="text-line">/</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </div>
    </div>
  );
}
