import type { TranslationKey } from "@/contexts/language/translations/id";
import type { ChecklistStep } from "./service";

/** The "get started" steps: where each one is done in the app. */
export const checklistSteps: Record<
  ChecklistStep,
  { title: TranslationKey; body: TranslationKey; action: TranslationKey; segment: string }
> = {
  upload: {
    title: "app.start.upload.title",
    body: "app.start.upload.body",
    action: "app.start.upload.action",
    segment: "template/baru",
  },
  layout: {
    title: "app.start.layout.title",
    body: "app.start.layout.body",
    action: "app.start.layout.action",
    segment: "template",
  },
  issue: {
    title: "app.start.issue.title",
    body: "app.start.issue.body",
    action: "app.start.issue.action",
    segment: "penerbitan/baru",
  },
  invite: {
    title: "app.start.invite.title",
    body: "app.start.invite.body",
    action: "app.start.invite.action",
    segment: "tim",
  },
};
