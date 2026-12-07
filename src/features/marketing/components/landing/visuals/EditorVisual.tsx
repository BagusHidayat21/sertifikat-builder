import { AlignCenter, AlignLeft, AlignRight, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { getT } from "@/contexts/language/server";
import { Window } from "./Window";

/** Corner handles of the selected text box. */
const HANDLES = ["-left-1 -top-1", "-right-1 -top-1", "-bottom-1 -left-1", "-bottom-1 -right-1"];

/** The layout editor: a certificate with the name field selected, and its text properties. */
export async function EditorVisual() {
  const t = await getT();

  return (
    <Window title={t("landing.specimen.title")}>
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <div className="bg-surface p-4 sm:p-6">
          {/* Paper stays light in dark mode. */}
          <div className="theme-light relative aspect-[1.414] rounded-md border border-line bg-paper p-[6%] text-center shadow-sm">
            <div className="absolute inset-[3%] rounded-sm border border-brand/30" />
            <p className="text-[0.55rem] font-semibold text-ink-soft sm:text-[0.65rem]">
              {t("landing.specimen.issuer")}
            </p>
            <p className="mt-[3%] font-certificate text-[0.95rem] font-bold text-ink sm:text-lg">
              {t("landing.specimen.title")}
            </p>
            <p className="mt-[2%] text-[0.55rem] italic text-ink-soft sm:text-[0.65rem]">
              {t("landing.specimen.awardedTo")}
            </p>
            <div className="relative mx-auto mt-[3%] w-[70%] border border-dashed border-brand-strong px-2 py-1">
              <p className="font-certificate text-base font-bold text-brand-strong sm:text-xl">
                {`{${t("landing.visual.nameField")}}`}
              </p>
              {HANDLES.map((position) => (
                <span
                  key={position}
                  className={`absolute size-2 rounded-[2px] border border-brand-strong bg-paper ${position}`}
                />
              ))}
            </div>
            <div className="mx-auto mt-[5%] h-1 w-1/2 rounded-full bg-line" />
            <div className="mx-auto mt-1.5 h-1 w-1/3 rounded-full bg-line" />
            <div className="absolute bottom-[8%] right-[7%] grid size-[14%] grid-cols-3 gap-[2px] rounded-[2px] border border-line p-[2px]">
              {Array.from({ length: 9 }, (_, i) => (
                <span key={i} className={i % 2 === 0 ? "bg-ink" : "bg-transparent"} />
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-line p-4 text-xs sm:block sm:space-y-4 sm:border-l sm:border-t-0">
          <p className="col-span-2 font-semibold text-ink">{t("landing.visual.properties")}</p>
          <Property label={t("landing.visual.font")}>
            <span className="flex items-center justify-between rounded-md border border-line px-2 py-1.5 font-certificate text-ink">
              Domine <ChevronDown className="size-3.5 text-ink-soft" />
            </span>
          </Property>
          <Property label={t("landing.visual.size")}>
            <span className="block rounded-md border border-line px-2 py-1.5 tabular-nums text-ink">
              32
            </span>
          </Property>
          <Property label={t("landing.visual.color")}>
            <span className="flex gap-2">
              <span className="size-5 rounded-full bg-ink" />
              <span className="size-5 rounded-full bg-brand-strong ring-2 ring-brand-strong ring-offset-2 ring-offset-paper" />
              <span className="size-5 rounded-full bg-verified" />
            </span>
          </Property>
          <Property label={t("landing.visual.align")}>
            <span className="inline-flex overflow-hidden rounded-md border border-line text-ink-soft">
              <AlignLeft className="size-7 p-1.5" />
              <AlignCenter className="size-7 bg-brand/10 p-1.5 text-brand-strong" />
              <AlignRight className="size-7 p-1.5" />
            </span>
          </Property>
        </div>
      </div>
    </Window>
  );
}

function Property({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-ink-soft">{label}</p>
      {children}
    </div>
  );
}
