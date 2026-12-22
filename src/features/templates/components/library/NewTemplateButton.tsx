"use client";

import type { Route } from "next";
import { Plus } from "lucide-react";
import { useState } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { TemplateDetailsDialog } from "./TemplateDetailsDialog";

/** "New template" with its dialog; opens the editor of the new template afterwards. */
export function NewTemplateButton({
  slug,
  variant = "primary",
  autoOpen = false,
}: {
  slug: string;
  variant?: "primary" | "secondary";
  autoOpen?: boolean;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(autoOpen);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonStyles({ variant, size: "sm" })}
      >
        <Plus aria-hidden="true" />
        {t("app.action.newTemplate")}
      </button>
      <TemplateDetailsDialog
        slug={slug}
        open={open}
        onOpenChange={setOpen}
        // The id comes from the insert just made; the route exists.
        editorHref={(id) => `/org/${slug}/templates/${id}` as Route}
      />
    </>
  );
}
