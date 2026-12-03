"use client";

import { useMemo, useState } from "react";
import type { Member } from "@/features/members";
import type { Template } from "@/features/templates";
import type { DateFormat } from "../components/generate/wizard/wizard-types";
import {
  checkRows,
  excelTargets,
  defaultValidity,
  expiryFor,
  filledManualRows,
  isEmail,
  issueFields,
  type ManualRecipient,
  missingValues,
  type Validity,
} from "../issue-plan";

export type IssueSource = "list" | "excel" | "manual";
export const ISSUE_STEPS = ["template", "recipients", "details", "review"] as const;

export interface ExcelSheet {
  fileName: string;
  columns: string[];
  rows: Record<string, string>[];
}

/** A recipient as the details and review steps see them, whatever the source. */
export interface IssueRecipient {
  key: string;
  name: string;
  email: string;
}

let manualCounter = 0;
export const blankManualRow = (): ManualRecipient => ({
  key: `temp-manual-${++manualCounter}`,
  name: "",
  email: "",
});

function todayInJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

interface UseIssueWizardOptions {
  templates: Template[];
  members: Member[];
  initialTemplateId?: string;
  initialSource?: IssueSource;
  /** Step to open on: 1 when the template was already chosen on the issue page. */
  initialStep?: number;
  /** Labels of the fixed Excel columns (name, email, number, description, date). */
  columnLabels: Record<string, string>;
}

/**
 * Everything the person answers while issuing: template, recipients (from the list, an Excel
 * file or typed in), dates and per-template values. Derives what is still missing per step.
 */
export function useIssueWizard({
  templates,
  members,
  initialTemplateId,
  initialSource = "list",
  initialStep = 0,
  columnLabels,
}: UseIssueWizardOptions) {
  const known = templates.some((t) => t.id === initialTemplateId);
  const [step, setStep] = useState(known ? initialStep : 0);
  const [templateId, setTemplateId] = useState(known ? initialTemplateId! : "");
  const [source, setSource] = useState<IssueSource>(initialSource);
  const [selected, setSelected] = useState<string[]>([]);
  const [sheet, setSheet] = useState<ExcelSheet | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [manual, setManual] = useState<ManualRecipient[]>(() => [blankManualRow()]);
  const [chosenIssueDate, setIssueDate] = useState(todayInJakarta);
  const [validity, setValidity] = useState<Validity>(() =>
    defaultValidity(templates.find((t) => t.id === initialTemplateId)?.layout_config),
  );
  const [customExpiry, setCustomExpiry] = useState("");
  const [dateFormat, setDateFormat] = useState<DateFormat>("dd-indonesian-yyyy");
  const [description, setDescription] = useState("");
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Record<string, Record<string, string>>>({});

  const template = templates.find((t) => t.id === templateId) ?? null;
  const layout = template?.layout_config ?? null;
  const fields = useMemo(
    () => issueFields(layout, Boolean(template?.is_dual_template)),
    [layout, template?.is_dual_template],
  );
  const targets = useMemo(
    () => excelTargets(fields, columnLabels, layout),
    [fields, columnLabels, layout],
  );
  // A template dated by one of its own dates (an internship's end date) takes the issue date from
  // that field; from Excel each row carries it, so the chosen date is only a fallback there.
  const issueDateFrom = layout?.issueDateFrom;
  const issueDate =
    issueDateFrom && source !== "excel" ? (custom[issueDateFrom] ?? "") : chosenIssueDate;
  const expiredDate = expiryFor(issueDate, validity, customExpiry);

  const recipients: IssueRecipient[] = useMemo(() => {
    if (source === "list") {
      const byId = new Map(members.map((m) => [m.id, m]));
      return selected
        .map((id) => byId.get(id))
        .filter((m): m is Member => Boolean(m))
        .map((m) => ({ key: m.id, name: m.name, email: m.email ?? "" }));
    }
    if (source === "manual") return filledManualRows(manual);
    return [];
  }, [source, selected, members, manual]);

  const problems = useMemo(
    () => (source === "excel" && sheet ? checkRows(sheet.rows, mapping, targets) : []),
    [source, sheet, mapping, targets],
  );
  const unmapped = targets.filter((target) => target.required && !mapping[target.id]);
  const count = source === "excel" ? (sheet?.rows.length ?? 0) : recipients.length;
  const badEmails =
    source === "manual" ? recipients.filter((r) => r.email && !isEmail(r.email)) : [];

  const missingCustom = source === "excel" ? [] : missingValues(fields.custom, custom);
  const missingScores =
    source === "excel"
      ? 0
      : recipients.filter((r) => missingValues(fields.scores, scores[r.key] ?? {}).length > 0)
          .length;
  // Other dates of such a template (the start) cannot come after the date it is issued on.
  const datesInOrder =
    !issueDateFrom ||
    source === "excel" ||
    (layout?.dateVariables ?? []).every((id) => !custom[id] || custom[id] <= issueDate);
  const datesOk =
    Boolean(issueDate) &&
    datesInOrder &&
    (validity === "none" || (Boolean(expiredDate) && expiredDate > issueDate));

  /** Why the person cannot move on from a step yet (null = they can). */
  const blocker = (index: number): string | null => {
    switch (ISSUE_STEPS[index]) {
      case "template":
        return template ? null : "app.issue.block.template";
      case "recipients":
        if (source === "excel") {
          if (!sheet || sheet.rows.length === 0) return "app.issue.block.excel";
          if (unmapped.length > 0) return "app.issue.block.mapping";
          return null;
        }
        if (count === 0) return "app.issue.block.recipients";
        if (badEmails.length > 0) return "app.issue.block.email";
        return null;
      case "details":
        if (!datesOk) return "app.issue.block.dates";
        if (missingCustom.length > 0 || missingScores > 0) return "app.issue.block.values";
        return null;
      case "review":
        return problems.length > 0 ? "app.issue.block.problems" : null;
    }
  };

  /** The first earlier step that still blocks opening `index` (null = it can be opened). */
  const blockedBefore = (index: number): string | null => {
    for (let i = 0; i < index; i++) {
      const reason = blocker(i);
      if (reason) return reason;
    }
    return null;
  };

  function chooseTemplate(id: string) {
    if (id === templateId) return;
    setTemplateId(id);
    // Each template starts on its own validity (e.g. an internship never expires).
    setValidity(defaultValidity(templates.find((t) => t.id === id)?.layout_config));
    // Values belong to the template's fields: start them again for another template.
    setCustom({});
    setScores({});
    setMapping({});
  }

  function setScore(recipientKey: string, fieldId: string, value: string) {
    setScores((current) => ({
      ...current,
      [recipientKey]: { ...current[recipientKey], [fieldId]: value },
    }));
  }

  function reset() {
    setStep(0);
    setSelected([]);
    setSheet(null);
    setMapping({});
    setManual([blankManualRow()]);
    setCustom({});
    setScores({});
  }

  return {
    step,
    setStep,
    template,
    templateId,
    chooseTemplate,
    layout,
    fields,
    targets,
    source,
    setSource,
    selected,
    setSelected,
    sheet,
    setSheet,
    mapping,
    setMapping,
    manual,
    setManual,
    recipients,
    count,
    problems,
    unmapped,
    issueDate,
    setIssueDate,
    issueDateFrom,
    validity,
    setValidity,
    customExpiry,
    setCustomExpiry,
    expiredDate,
    dateFormat,
    setDateFormat,
    description,
    setDescription,
    custom,
    setCustom,
    scores,
    setScore,
    blocker,
    blockedBefore,
    reset,
  };
}

export type IssueWizardState = ReturnType<typeof useIssueWizard>;
