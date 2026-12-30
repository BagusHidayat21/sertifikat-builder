import type { AppLanguage } from "@/lib/i18n/format";
import { HELP_CATEGORIES } from "../content";
import type { SupportTicketCategory, SupportTicketPriority, SupportTicketStatus } from "../types";

export const STATUS_BADGE_CLASSES: Record<SupportTicketStatus, string> = {
  open: "bg-brand/10 text-brand-strong",
  in_progress: "bg-warning/15 text-warning",
  waiting_customer: "bg-warning/15 text-warning",
  resolved: "bg-verified/10 text-verified",
  closed: "bg-surface text-ink-soft",
};

export const PRIORITY_BADGE_CLASSES: Record<SupportTicketPriority, string> = {
  low: "bg-surface text-ink-soft",
  normal: "bg-surface text-ink",
  high: "bg-warning/15 text-warning",
  urgent: "bg-danger/10 text-danger",
};

export function supportCategoryLabel(
  category: SupportTicketCategory,
  language: AppLanguage,
  otherLabel: string,
): string {
  if (category === "other") return otherLabel;
  return HELP_CATEGORIES.find((c) => c.id === category)?.title[language] ?? otherLabel;
}
