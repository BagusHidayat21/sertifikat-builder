"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  LANGUAGE_COOKIE,
  LANGUAGE_COOKIE_MAX_AGE,
  createTranslator,
  getDictionary,
  isLanguage,
  type Language,
  type Translate,
} from "./config";

export type { Language, Translate, TranslationKey } from "./config";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  /**
   * Accepts any string because older pages build keys at runtime. New code passes a literal key,
   * which the editor completes from the dictionary.
   */
  t: (key: string, values?: Parameters<Translate>[1]) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

function readCookie(): string | undefined {
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${LANGUAGE_COOKIE}=`))
    ?.split("=")[1];
}

function persist(lang: Language) {
  document.cookie = `${LANGUAGE_COOKIE}=${lang}; path=/; max-age=${LANGUAGE_COOKIE_MAX_AGE}; samesite=lax`;
  try {
    window.localStorage.setItem(LANGUAGE_COOKIE, lang);
  } catch {}
}

interface LanguageProviderProps {
  children: ReactNode;
  /**
   * The language the server rendered with (from `getLanguage()`). When given, the first render
   * already matches the server and changing language re-renders Server Components too.
   * Without it (legacy pages) the saved language is applied right after hydration.
   */
  initialLanguage?: Language;
}

export function LanguageProvider({ children, initialLanguage }: LanguageProviderProps) {
  const router = useRouter();
  const serverRendered = initialLanguage !== undefined;
  const [language, setLanguageState] = useState<Language>(initialLanguage ?? "en");

  const setLanguage = (lang: Language) => {
    persist(lang);
    setLanguageState(lang);
    // Server Components read the cookie, so ask them to render again in the new language.
    if (serverRendered) router.refresh();
  };

  // Apply the saved choice once after hydration. Older visitors only have it in localStorage:
  // copy it into the cookie so the server renders their language from now on.
  useEffect(() => {
    let saved: string | null | undefined = readCookie();
    if (!isLanguage(saved)) {
      try {
        saved = window.localStorage.getItem(LANGUAGE_COOKIE);
      } catch {}
      if (isLanguage(saved)) persist(saved);
    }
    if (!isLanguage(saved) || saved === language) return;
    // Intentional: must happen after hydration so the first client render matches the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLanguageState(saved);
    if (serverRendered) router.refresh();
    // Runs once on mount by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const dictionary = getDictionary(language);
  const t = useMemo(
    () => createTranslator(language) as LanguageContextType["t"],
    // Include `dictionary` so HMR / Fast Refresh refreshes `t` when translation files change.
    [language, dictionary],
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
