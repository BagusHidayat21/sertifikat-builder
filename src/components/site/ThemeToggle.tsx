"use client";

import { Moon, Sun } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import { buttonStyles } from "./button-styles";
import { toggleTheme } from "./theme";

/**
 * Switches between light and dark. The icon is chosen by CSS (the `dark` class), not by state,
 * so the server and the browser render the same markup.
 */
export function ThemeToggle() {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={t("site.theme.toggle")}
      title={t("site.theme.toggle")}
      className={buttonStyles({ variant: "ghost", size: "icon" })}
    >
      <Moon className="dark:hidden" aria-hidden="true" />
      <Sun className="hidden dark:block" aria-hidden="true" />
    </button>
  );
}
