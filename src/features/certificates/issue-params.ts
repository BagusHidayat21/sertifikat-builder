/**
 * Turns the answers of the issue page into the generator's parameters, and one recipient into
 * render values for the review preview. Pure: no DOM, no I/O.
 */

import type { Member } from "@/features/members";
import type { Template } from "@/features/templates";
import type { RenderValues } from "@/lib/render/build-render-params";
import type { QuickGenerateParams } from "./components/generate/QuickGenerateModal";
import type { DateFormat } from "./components/generate/wizard/wizard-types";
import { toIsoDate } from "@/lib/utils/excel-import";
import { type IssueFields, isRequired, isSheetSource, mapRows } from "./issue-plan";

export interface IssueAnswers {
  template: Template;
  source: "list" | "excel" | "paste" | "manual";
  fields: IssueFields;
  /** Picked or typed recipients (list and manual sources). */
  recipients: Array<{ key: string; name: string; email: string }>;
  members: Member[];
  /** The sheet rows that will be issued (all of them, or the chosen run). */
  sheetRows: Record<string, string>[];
  mapping: Record<string, string>;
  issueDate: string;
  expiredDate: string;
  dateFormat: DateFormat;
  description: string;
  /** Optional group/batch name stored on every certificate created in this run. */
  batchName?: string;
  custom: Record<string, string>;
  scores: Record<string, Record<string, string>>;
  /** Whether to draw digital signature photo layers (default: true). */
  includeSignatures?: boolean;
}

/** A typed-in recipient as the generator's member shape (no member row behind it). */
function manualMember(recipient: { key: string; name: string; email: string }): Member {
  return { id: recipient.key, name: recipient.name.trim(), email: recipient.email.trim() || null };
}

function pick(values: Record<string, string> | undefined, ids: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of ids) {
    const value = values?.[id]?.trim();
    if (value) out[id] = value;
  }
  return out;
}

export function buildIssueParams(answers: IssueAnswers): QuickGenerateParams {
  const { template, fields } = answers;
  const dates = {
    certificate_no: "",
    description: answers.description.trim(),
    issue_date: answers.issueDate,
    expired_date: answers.expiredDate,
    // An empty end date here is a choice (never expires), not a missing value.
    no_expiry: !answers.expiredDate,
  };
  const scoreIds = fields.scores.map((f) => f.id);

  if (isSheetSource(answers.source)) {
    // Only required columns (see isRequired): the generator refuses rows where these are empty.
    const required = (list: IssueFields["custom"]) =>
      Object.fromEntries(
        list
          .filter((field) => isRequired(field) && answers.mapping[field.id])
          .map((field) => [field.id, answers.mapping[field.id]]),
      );
    return {
      template,
      dataSource: "excel",
      dateFormat: answers.dateFormat,
      excelData: mapRows(
        answers.sheetRows,
        answers.mapping,
        dates.description,
        template.layout_config?.issueDateFrom,
      ),
      excelMainMapping: { name: answers.mapping.name, ...required(fields.custom) },
      excelScoreMapping: template.is_dual_template ? required(fields.scores) : undefined,
      certificateData: dates,
      batchName: answers.batchName?.trim() || undefined,
      includeSignatures: answers.includeSignatures ?? true,
    };
  }

  const byId = new Map(answers.members.map((m) => [m.id, m]));
  const members = answers.recipients.map((r) =>
    answers.source === "list" ? (byId.get(r.key) ?? manualMember(r)) : manualMember(r),
  );
  const scoreDataMap = Object.fromEntries(
    answers.recipients.map((r) => [r.key, pick(answers.scores[r.key], scoreIds)]),
  );
  return {
    template,
    dataSource: "member",
    dateFormat: answers.dateFormat,
    members,
    certificateData: {
      ...dates,
      ...pick(
        answers.custom,
        fields.custom.map((f) => f.id),
      ),
    },
    scoreDataMap: scoreIds.length > 0 ? scoreDataMap : undefined,
    batchName: answers.batchName?.trim() || undefined,
    includeSignatures: answers.includeSignatures ?? true,
  };
}

/**
 * Render values of the recipient at `index` (0 = the first one issued), with a sample number:
 * the real one is made at issue.
 */
export function recipientValues(
  answers: IssueAnswers,
  sample: {
    certificateNo: string;
    checkNumber: string;
    verifyUrl: string;
    /** Numbered template variables (e.g. registration_no), formatted as samples. */
    variables: Record<string, string>;
  },
  index = 0,
): RenderValues | null {
  const { fields } = answers;
  const scoreIds = fields.scores.map((f) => f.id);
  let name = "";
  let certData: Record<string, string> = {};
  let scoreData: Record<string, string> | undefined;
  let excelRowData: Record<string, string> | undefined;
  let description = answers.description.trim();
  let issueDate = answers.issueDate;

  if (isSheetSource(answers.source)) {
    const [row] = mapRows(
      answers.sheetRows.slice(index, index + 1),
      answers.mapping,
      description,
      answers.template.layout_config?.issueDateFrom,
    );
    if (!row) return null;
    const text = (id: string) => String(row[id] ?? "").trim();
    name = text("name");
    description = text("description") || description;
    issueDate = toIsoDate(text("issue_date")) || issueDate;
    excelRowData = pick(
      Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? "")])),
      fields.custom.map((f) => f.id),
    );
    scoreData = pick(Object.fromEntries(scoreIds.map((id) => [id, text(id)])), scoreIds);
  } else {
    const recipient = answers.recipients[index];
    if (!recipient) return null;
    name = recipient.name.trim();
    certData = pick(
      answers.custom,
      fields.custom.map((f) => f.id),
    );
    scoreData = pick(answers.scores[recipient.key], scoreIds);
  }

  return {
    memberName: name,
    certData,
    final: {
      certificate_no: sample.certificateNo,
      description,
      issue_date: issueDate,
      expired_date: answers.expiredDate,
    },
    dateFormat: answers.dateFormat,
    excelRowData,
    scoreData,
    numberingVars: {
      ...sample.variables,
      check_number: sample.checkNumber,
      verify_url: sample.verifyUrl,
      nama_kapital: name.toLocaleUpperCase("id-ID"),
    },
    computed: answers.template.layout_config?.computed,
    dateVariables: answers.template.layout_config?.dateVariables,
  };
}
