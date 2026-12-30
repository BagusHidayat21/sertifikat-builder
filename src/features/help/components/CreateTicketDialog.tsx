"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { createSupportTicketAction } from "../actions";
import {
  SUPPORT_CATEGORIES,
  SUPPORT_PRIORITIES,
  type SupportTicketCategory,
  type SupportTicketPriority,
} from "../types";
import { supportCategoryLabel } from "./ticket-badges";

interface CreateTicketDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationSlug?: string;
  initialCategory?: SupportTicketCategory;
  onCreated: () => void;
}

/** Modal form matching the dashboard's AppDialog look for submitting a real support ticket. */
export function CreateTicketDialog({
  open,
  onOpenChange,
  organizationSlug,
  initialCategory = "issuance",
  onCreated,
}: CreateTicketDialogProps) {
  const { t, language } = useLanguage();
  const [category, setCategory] = useState<SupportTicketCategory>(initialCategory);
  const [priority, setPriority] = useState<SupportTicketPriority>("normal");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (subject.trim().length < 3 || description.trim().length < 5) {
      toast.error(t("app.support.createFailed"));
      return;
    }

    setSubmitting(true);
    const res = await createSupportTicketAction({
      ...(organizationSlug ? { slug: organizationSlug } : {}),
      category,
      priority,
      subject: subject.trim(),
      description: description.trim(),
    });
    setSubmitting(false);

    if (!res.ok) {
      toast.error(
        res.error === "not_ready"
          ? t("app.helpCenter.migrationPending")
          : t("app.support.createFailed"),
      );
      return;
    }

    toast.success(t("app.support.created", { ticketNo: res.ticketNo ?? "" }));
    setSubject("");
    setDescription("");
    setPriority("normal");
    onOpenChange(false);
    onCreated();
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title={t("app.support.createTitle")}
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className={cn(dialogBody, "space-y-4")}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="st-category" className="block text-sm font-medium text-ink">
                {t("app.support.category")}
              </label>
              <select
                id="st-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                className={cn(inputStyles, "h-10")}
              >
                {SUPPORT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {supportCategoryLabel(cat, language, t("app.support.category.other"))}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="st-priority" className="block text-sm font-medium text-ink">
                {t("app.support.priority")}
              </label>
              <select
                id="st-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
                className={cn(inputStyles, "h-10")}
              >
                {SUPPORT_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {t(`app.support.priority.${p}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="st-subject" className="block text-sm font-medium text-ink">
              {t("app.support.subject")}
            </label>
            <input
              id="st-subject"
              type="text"
              required
              minLength={3}
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={t("app.helpCenter.ticketSubjectPlaceholder")}
              className={cn(inputStyles, "h-10")}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="st-description" className="block text-sm font-medium text-ink">
              {t("app.support.description")}
            </label>
            <textarea
              id="st-description"
              required
              minLength={5}
              maxLength={4000}
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("app.helpCenter.ticketDetailsPlaceholder")}
              className={cn(inputStyles, "h-auto min-h-[10rem] w-full resize-y py-2.5")}
            />
          </div>
        </div>

        <div className={dialogFooter}>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            {t("common.cancel")}
          </button>
          <button type="submit" disabled={submitting} className={buttonStyles({ size: "sm" })}>
            {submitting && (
              <Loader2
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            )}
            {t("app.support.createSubmit")}
          </button>
        </div>
      </form>
    </AppDialog>
  );
}
