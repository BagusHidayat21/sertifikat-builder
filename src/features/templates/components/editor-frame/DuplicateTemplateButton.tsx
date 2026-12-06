"use client";

import { useRouter } from "next/navigation";
import { Copy, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { duplicateTemplate } from "../../actions";

interface DuplicateTemplateButtonProps {
  slug: string;
  templateId: string;
  disabled?: boolean;
  label: string;
  busyLabel: string;
}

/** Duplicates the open template inside the same organization and opens the copy in the editor. */
export function DuplicateTemplateButton({
  slug,
  templateId,
  disabled = false,
  label,
  busyLabel,
}: DuplicateTemplateButtonProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [duplicating, setDuplicating] = useState(false);

  async function handleDuplicate() {
    if (duplicating || disabled) return;
    setDuplicating(true);
    try {
      const result = await duplicateTemplate(slug, templateId);
      if (result.ok && result.id) {
        toast.success(t("app.templates.duplicated"));
        router.push(orgHref(slug, `template/${result.id}`));
        return;
      }
      toast.error(t("app.templates.duplicateFailed"));
    } catch {
      toast.error(t("app.templates.duplicateFailed"));
    } finally {
      setDuplicating(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleDuplicate()}
      disabled={duplicating || disabled}
      aria-busy={duplicating}
      className={buttonStyles({ variant: "secondary", size: "sm" })}
    >
      {duplicating ? (
        <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <Copy aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{duplicating ? busyLabel : label}</span>
    </button>
  );
}
