/** Pure helpers of the organization overview. */

export interface OverviewCounts {
  templates: number;
  readyTemplates: number;
  certificates: number;
  certificatesThisMonth: number;
  recipients: number;
  /** Active members of the organization, the viewer included. */
  team: number;
}

export type ChecklistStep = "upload" | "layout" | "issue" | "invite";

export interface Checklist {
  steps: { id: ChecklistStep; done: boolean }[];
  /** The first step not done yet, or null when everything is done. */
  next: ChecklistStep | null;
}

/** "Get started" for a new organization, worked out from what already exists. */
export function checklistFrom(counts: OverviewCounts): Checklist {
  const steps: Checklist["steps"] = [
    { id: "upload", done: counts.templates > 0 },
    { id: "layout", done: counts.readyTemplates > 0 },
    { id: "issue", done: counts.certificates > 0 },
    { id: "invite", done: counts.team > 1 },
  ];
  return { steps, next: steps.find((step) => !step.done)?.id ?? null };
}

/** Midnight on the first day of the month of `date`, in the server's time zone. */
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}
