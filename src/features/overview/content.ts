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

/** Shortcuts shown once the get-started steps are done. `designOnly` hides one from staff. */
export const quickActions: readonly {
  title: TranslationKey;
  body: TranslationKey;
  segment: string;
  icon: "issue" | "template" | "recipients" | "team";
  designOnly?: boolean;
}[] = [
  {
    title: "app.quick.issue.title",
    body: "app.quick.issue.body",
    segment: "penerbitan/baru",
    icon: "issue",
  },
  {
    title: "app.quick.template.title",
    body: "app.quick.template.body",
    segment: "template/baru",
    icon: "template",
    designOnly: true,
  },
  {
    title: "app.quick.recipients.title",
    body: "app.quick.recipients.body",
    segment: "penerima",
    icon: "recipients",
  },
  { title: "app.quick.team.title", body: "app.quick.team.body", segment: "tim", icon: "team" },
];
