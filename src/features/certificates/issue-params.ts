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
import { autoPopulatePrestasi } from "@/lib/utils/score-predicates";
import { type IssueFields, isRequired, isSheetSource, mapRows } from "./issue-plan";
import { buildVerifyUrl } from "./numbering";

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

/** Columns filled by the generator itself rather than placed in `excelRowData`. */
const SYSTEM_PREVIEW_KEYS = new Set([
  "member_id",
  "name",
  "recipient",
  "certificate_no",
  "cert_no",
  "issue_date",
  "expired_date",
  "description",
  "email",
  "organization",
  "phone",
  "job",
  "address",
  "city",
  "notes",
  "date",
  "expiry",
]);

/**
 * Render values of the recipient at `index` (0 = the first one issued). Uses real values from the
 * row (including `certificate_no` and any mapped numbering variables) and only falls back to
 * `sample` when the row leaves them empty.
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
  let finalCertificateNo = sample.certificateNo;
  const numberingVars: Record<string, string> = { ...sample.variables };

  if (isSheetSource(answers.source)) {
    const [row] = mapRows(
      answers.sheetRows.slice(index, index + 1),
      answers.mapping,
      description,
      answers.template.layout_config?.issueDateFrom,
    );
    if (!row) return null;
    const text = (id: string) => String(row[id] ?? "").trim();
    name = text("name") || text("recipient");
    description = text("description") || description;
    issueDate = toIsoDate(text("issue_date")) || toIsoDate(text("date")) || issueDate;

    const rowCertNo = text("certificate_no") || text("cert_no");
    if (rowCertNo) finalCertificateNo = rowCertNo;

    const allRowData: Record<string, string> = {};
    for (const [key, value] of Object.entries(row)) {
      if (SYSTEM_PREVIEW_KEYS.has(key)) continue;
      const trimmed = String(value ?? "").trim();
      if (trimmed) allRowData[key] = trimmed;
    }
    excelRowData = {
      ...allRowData,
      ...pick(
        Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? "")])),
        fields.custom.map((f) => f.id),
      ),
    };

    const rawScores = pick(Object.fromEntries(scoreIds.map((id) => [id, text(id)])), scoreIds);
    scoreData = Object.keys(rawScores).length > 0 ? autoPopulatePrestasi(rawScores) : rawScores;

    for (const key of Object.keys(numberingVars)) {
      const rowVal = text(key);
      if (rowVal) numberingVars[key] = rowVal;
    }
  } else {
    const recipient = answers.recipients[index];
    if (!recipient) return null;
    name = recipient.name.trim();
    certData = pick(
      answers.custom,
      fields.custom.map((f) => f.id),
    );
    const rawScores = pick(answers.scores[recipient.key], scoreIds);
    scoreData = Object.keys(rawScores).length > 0 ? autoPopulatePrestasi(rawScores) : rawScores;
  }

  const verifyUrl = buildVerifyUrl(sample.checkNumber || finalCertificateNo);

  return {
    memberName: name,
    certData,
    final: {
      certificate_no: finalCertificateNo,
      description,
      issue_date: issueDate,
      expired_date: answers.expiredDate,
    },
    dateFormat: answers.dateFormat,
    excelRowData,
    scoreData,
    numberingVars: {
      ...numberingVars,
      check_number: sample.checkNumber,
      verify_url: verifyUrl,
      nama_kapital: name.toLocaleUpperCase("id-ID"),
    },
    computed: answers.template.layout_config?.computed,
    dateVariables: answers.template.layout_config?.dateVariables,
  };
}
