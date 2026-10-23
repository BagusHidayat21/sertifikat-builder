"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { en } from "./translations/en";
import { id } from "./translations/id";

export type Language = "en" | "id";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

type Translations = Record<Language, Record<string, string>>;

const translations: Translations = { en, id };

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Must render the same on the server and on the first client render (otherwise React reports a
  // hydration mismatch), so start with the default and apply the saved language right after mount.
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("ecert-language");
      // Intentional: applying the saved language must happen after hydration (see comment above).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved === "en" || saved === "id") setLanguageState(saved);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem("ecert-language", lang);
    } catch {}
  };

  const t = (key: string): string => {
    return translations[language][key] ?? key;
  };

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
