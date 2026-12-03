"use client";

import { UserPlus } from "lucide-react";
import { useState } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { RecipientFormDialog } from "./RecipientFormDialog";

/** "Add recipient" in the page header, with its dialog. */
export function AddRecipientButton({
  slug,
  variant = "primary",
}: {
  slug: string;
  variant?: "primary" | "secondary";
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonStyles({ variant, size: "sm" })}
      >
        <UserPlus aria-hidden="true" />
        {t("app.recipients.add")}
      </button>
      <RecipientFormDialog slug={slug} open={open} onOpenChange={setOpen} />
    </>
  );
}
