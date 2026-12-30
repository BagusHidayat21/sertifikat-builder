"use client";

import { useLanguage } from "@/contexts/language";
import { buttonStyles } from "./button-styles";

/** Switches between Indonesian and English. Shows the language you would switch to. */
export function LanguageToggle() {
  const { language, setLanguage, t } = useLanguage();
  const next = language === "id" ? "en" : "id";
  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      aria-label={t("site.language.switch")}
      title={t("site.language.switch")}
      lang={next}
      className={buttonStyles({
        variant: "ghost",
        size: "icon",
        className:
          "size-8 rounded-full text-[0.7rem] font-bold tracking-wide text-ink-soft hover:bg-paper hover:text-ink",
      })}
    >
      {next.toUpperCase()}
    </button>
  );
}
