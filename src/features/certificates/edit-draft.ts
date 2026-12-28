/**
 * Pure draft helpers for editing an existing certificate (extracted from useEditCertificate.ts).
 */
import type { Template } from "@/features/templates";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import { fieldLabel, issueFields } from "./issue-plan";
import type { RerenderEdits } from "./rerender";
import type { Certificate, CertificateRenderData } from "./types";

export interface EditDraft {
  certificate_no: string;
  name: string;
  description: string;
  issue_date: string;
  expired_date: string;
  category: string;
}

export type EditField = keyof EditDraft;
export type EditErrors = Partial<Record<EditField, string>>;

export interface CustomEditField {
  id: string;
  label: string;
}

const STANDARD_SKIP_KEYS = new Set([
  "certificate_no",
  "name",
  "nama",
  "description",
  "issue_date",
  "expired_date",
  "score_date",
  "expiry_date",
  "check_number",
  "verify_url",
  "nama_kapital",
]);

export function certificateToDraft(cert: Certificate): EditDraft {
  return {
    certificate_no: cert.certificate_no || "",
    name: cert.name || "",
    description: cert.description || "",
    issue_date: cert.issue_date ? cert.issue_date.slice(0, 10) : "",
    expired_date: cert.expired_date ? cert.expired_date.slice(0, 10) : "",
    category: cert.category || "",
  };
}

export function extractCustomFieldsAndValues(
  template: Template | null,
  layout: TemplateLayoutConfig | null,
  renderData: CertificateRenderData | null,
): { fields: CustomEditField[]; values: Record<string, string> } {
  if (!renderData) return { fields: [], values: {} };
  const fields: CustomEditField[] = [];
  const seen = new Set<string>();
  const addField = (id: string, label?: string) => {
    if (!id || STANDARD_SKIP_KEYS.has(id) || seen.has(id)) return;
    seen.add(id);
    fields.push({ id, label: label ?? fieldLabel(id) });
  };

  if (layout) {
    const discovered = issueFields(layout, Boolean(template?.is_dual_template));
    for (const f of [...discovered.custom, ...discovered.scores]) {
      addField(f.id, f.label);
    }
  }
  for (const source of [
    renderData.numberingVars,
    renderData.excelRowData,
    renderData.scoreData,
    renderData.certData,
  ]) {
    if (!source) continue;
    for (const key of Object.keys(source)) {
      addField(key);
    }
  }

  const values: Record<string, string> = {};
  for (const { id } of fields) {
    const raw =
      renderData.numberingVars?.[id] ??
      renderData.scoreData?.[id] ??
      renderData.excelRowData?.[id] ??
      renderData.certData?.[id] ??
      "";
    values[id] = typeof raw === "string" ? raw : String(raw ?? "");
  }
  return { fields, values };
}

export function toRerenderEdits(
  draft: EditDraft,
  customDraft: Record<string, string>,
  hasCustomChanges: boolean,
): RerenderEdits {
  return {
    certificate_no: draft.certificate_no.trim(),
    name: draft.name.trim(),
    description: draft.description,
    issue_date: draft.issue_date,
    expired_date: draft.expired_date,
    ...(hasCustomChanges ? { customValues: customDraft } : {}),
  };
}

/** Fields that appear on the certificate image; changing only the category needs no re-render. */
export const RENDERED_FIELDS: EditField[] = [
  "certificate_no",
  "name",
  "description",
  "issue_date",
  "expired_date",
];

const MAX_NAME = 120;
const MAX_NUMBER = 100;
const MAX_DESCRIPTION = 500;

const isValidDate = (value: string) => !Number.isNaN(new Date(value).getTime());

/** Validation messages are translation keys; the dialog translates them. */
export function validateEditDraft(draft: EditDraft): EditErrors {
  const errors: EditErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = "certificates.edit.error.nameRequired";
  else if (name.length > MAX_NAME) errors.name = "certificates.edit.error.nameTooLong";

  const number = draft.certificate_no.trim();
  if (!number) errors.certificate_no = "certificates.edit.error.numberRequired";
  else if (number.length > MAX_NUMBER)
    errors.certificate_no = "certificates.edit.error.numberTooLong";

  if (!draft.issue_date) errors.issue_date = "certificates.edit.error.issueRequired";
  else if (!isValidDate(draft.issue_date))
    errors.issue_date = "certificates.edit.error.dateInvalid";

  if (draft.expired_date) {
    if (!isValidDate(draft.expired_date))
      errors.expired_date = "certificates.edit.error.dateInvalid";
    else if (draft.issue_date && draft.expired_date < draft.issue_date)
      errors.expired_date = "certificates.edit.error.expiredBeforeIssue";
  }
  if (draft.description.length > MAX_DESCRIPTION)
    errors.description = "certificates.edit.error.descriptionTooLong";
  return errors;
}
