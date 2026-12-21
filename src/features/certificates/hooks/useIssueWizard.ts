"use client";

import { useMemo, useState } from "react";
import type { Member } from "@/features/members";
import type { Template } from "@/features/templates";
import { hasSignatureLayers } from "@/lib/render/utils/template-asset-url";
import { formatIsoDateInTimeZone } from "@/lib/i18n/format";
import { getBrowserTimeZone } from "@/lib/i18n/timezone";
import type { DateFormat } from "../components/generate/wizard/wizard-types";
import {
  defaultValidity,
  excelTargets,
  expiryFor,
  issueFields,
  missingValues,
  type Validity,
} from "../issue-plan";
import { type IssueSource, type ExcelSheet, useIssueRecipients } from "./useIssueRecipients";
import { suggestBatchNameFromFilename } from "../issue-retry";

export {
  blankManualRow,
  type ExcelSheet,
  type IssueRecipient,
  type IssueSource,
} from "./useIssueRecipients";
export const ISSUE_STEPS = ["template", "recipients", "details", "review"] as const;

function todayInJakarta(): string {
  return formatIsoDateInTimeZone(new Date(), getBrowserTimeZone());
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
  /** Name of a pasted column without a title ("Kolom 2"); keep it stable between renders. */
  untitledColumn: (position: number) => string;
}

/**
 * Everything the person answers while issuing: template, recipients (from the list, an Excel
 * file, pasted rows or typed in), dates and per-template values. Derives what is still missing per step.
 */
export function useIssueWizard({
  templates,
  members,
  initialTemplateId,
  initialSource = "list",
  initialStep = 0,
  columnLabels,
  untitledColumn,
}: UseIssueWizardOptions) {
  const known = templates.some((t) => t.id === initialTemplateId);
  const [step, setStep] = useState(known ? initialStep : 0);
  const [templateId, setTemplateId] = useState(known ? initialTemplateId! : "");
  const [chosenIssueDate, setIssueDate] = useState(todayInJakarta);
  const [validity, setValidity] = useState<Validity>(() =>
    defaultValidity(templates.find((t) => t.id === initialTemplateId)?.layout_config),
  );
  const [customExpiry, setCustomExpiry] = useState("");
  const [dateFormat, setDateFormat] = useState<DateFormat>("dd-indonesian-yyyy");
  const [description, setDescription] = useState("");
  const [batchName, setBatchNameState] = useState("");
  const [batchNameManual, setBatchNameManual] = useState(false);
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Record<string, Record<string, string>>>({});
  const [includeSignatures, setIncludeSignatures] = useState(true);

  const template = templates.find((t) => t.id === templateId) ?? null;
  const layout = template?.layout_config ?? null;
  const hasSignatures = useMemo(() => hasSignatureLayers(layout), [layout]);
  const fields = useMemo(
    () => issueFields(layout, Boolean(template?.is_dual_template)),
    [layout, template?.is_dual_template],
  );
  const targets = useMemo(
    () => excelTargets(fields, columnLabels, layout),
    [fields, columnLabels, layout],
  );
  const people = useIssueRecipients({ members, targets, initialSource, untitledColumn });
  const { fromSheet, recipients } = people;
  // A template dated by one of its own dates (an internship's end date) takes the issue date from
  // that field; from Excel each row carries it, so the chosen date is only a fallback there.
  const issueDateFrom = layout?.issueDateFrom;
  const issueDate = issueDateFrom && !fromSheet ? (custom[issueDateFrom] ?? "") : chosenIssueDate;
  const expiredDate = expiryFor(issueDate, validity, customExpiry);

  const missingCustom = fromSheet ? [] : missingValues(fields.custom, custom);
  const missingScores = fromSheet
    ? 0
    : recipients.filter((r) => missingValues(fields.scores, scores[r.key] ?? {}).length > 0).length;
  // Other dates of such a template (the start) cannot come after the date it is issued on.
  const datesInOrder =
    !issueDateFrom ||
    fromSheet ||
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
        return people.recipientsBlocker();
      case "details":
        if (!datesOk) return "app.issue.block.dates";
        if (missingCustom.length > 0 || missingScores > 0) return "app.issue.block.values";
        return null;
      case "review":
        // The rows to issue are chosen above the review preview.
        if (fromSheet && !people.selectedIndices) return "app.issue.block.range";
        return people.problems.length > 0 ? "app.issue.block.problems" : null;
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
    setIncludeSignatures(true);
    people.resetMapping();
  }

  function setScore(recipientKey: string, fieldId: string, value: string) {
    setScores((current) => ({
      ...current,
      [recipientKey]: { ...current[recipientKey], [fieldId]: value },
    }));
  }

  function setBatchName(value: string) {
    setBatchNameState(value);
    setBatchNameManual(value.trim().length > 0);
  }

  function setSheet(next: ExcelSheet | null) {
    people.setSheet(next);
    if (next?.fileName && !batchNameManual) {
      const suggested = suggestBatchNameFromFilename(next.fileName);
      if (suggested) setBatchNameState(suggested);
    }
  }

  function reset() {
    setStep(0);
    people.clearRecipients();
    setBatchNameState("");
    setBatchNameManual(false);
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
    ...people,
    setSheet,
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
    batchName,
    setBatchName,
    custom,
    setCustom,
    scores,
    setScore,
    hasSignatures,
    includeSignatures,
    setIncludeSignatures,
    blocker,
    blockedBefore,
    reset,
  };
}

export type IssueWizardState = ReturnType<typeof useIssueWizard>;
