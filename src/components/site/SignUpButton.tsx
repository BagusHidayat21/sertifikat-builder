"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/language";
import { buttonStyles, type ButtonStyleProps } from "./button-styles";

/** "Try it free": opens the sign-up form. Server components can place it anywhere on a page. */
export function SignUpButton({ size = "lg" }: Pick<ButtonStyleProps, "size">) {
  const { t } = useLanguage();
  const { openAuthDialog } = useAuth();
  return (
    <button
      type="button"
      onClick={() => openAuthDialog("register")}
      className={buttonStyles({ size })}
    >
      {t("site.account.signUp")}
    </button>
  );
}
