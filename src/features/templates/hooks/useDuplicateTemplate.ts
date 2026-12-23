"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";
import { duplicateTemplate } from "../actions";

/** Shared template duplication flow (used by TemplateEditorHeader and TemplateActions). */
export function useDuplicateTemplate(slug: string) {
  const { t } = useLanguage();
  const router = useRouter();
  const [duplicating, setDuplicating] = useState(false);

  async function duplicate(templateId: string, onDone?: () => void) {
    if (duplicating) return;
    setDuplicating(true);
    try {
      const result = await duplicateTemplate(slug, templateId);
      if (!result.ok || !result.id) {
        toast.error(t("app.templates.duplicateFailed"));
        return;
      }
      toast.success(t("app.templates.duplicated"));
      onDone?.();
      router.push(`/org/${slug}/templates/${result.slug || result.id}` as Route);
    } finally {
      setDuplicating(false);
    }
  }

  return { duplicating, duplicate };
}
