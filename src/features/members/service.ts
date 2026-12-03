import { z } from "zod";

/**
 * Pure rules for recipients (`members`): the form/import schema and the mapping of spreadsheet
 * columns. Used by the Server Actions and by the browser (to check before sending).
 */

/** Text that may be missing (null from FormData) or empty; stored as null then. */
const optional = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" ? value : ""),
    z
      .string()
      .trim()
      .max(max)
      .transform((value) => value || null),
  );

export const memberSchema = z.object({
  name: z.preprocess(
    (value) => (typeof value === "string" ? value : ""),
    z.string().trim().min(1).max(200),
  ),
  email: z.preprocess(
    (value) => (typeof value === "string" ? value.trim().toLowerCase() : ""),
    z.union([z.literal(""), z.email().max(254)]).transform((value) => value || null),
  ),
  phone: optional(30),
  organization: optional(200),
  job: optional(120),
  date_of_birth: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : ""),
    z.union([z.literal(""), z.iso.date()]).transform((value) => value || null),
  ),
  address: optional(500),
  city: optional(120),
  notes: optional(1000),
});

export type MemberValues = z.infer<typeof memberSchema>;
export type MemberField = keyof MemberValues;

export const MEMBER_FIELDS: readonly MemberField[] = [
  "name",
  "email",
  "phone",
  "organization",
  "job",
  "date_of_birth",
  "address",
  "city",
  "notes",
];

/** The most rows one import may hold. */
export const IMPORT_LIMIT = 2000;

/** Header names (lower case, spaces/underscores removed) understood for each field. */
const HEADERS: Record<MemberField, readonly string[]> = {
  name: ["name", "nama", "namalengkap", "fullname", "peserta"],
  email: ["email", "e-mail", "surel"],
  phone: ["phone", "telepon", "telp", "nohp", "hp", "whatsapp", "wa", "nomorhp"],
  organization: ["organization", "organisasi", "instansi", "perusahaan", "sekolah", "kampus"],
  job: ["job", "pekerjaan", "jabatan", "posisi", "position"],
  date_of_birth: ["dateofbirth", "tanggallahir", "tgllahir", "birthdate", "dob"],
  address: ["address", "alamat"],
  city: ["city", "kota", "kabupaten"],
  notes: ["notes", "catatan", "keterangan", "note"],
};

function headerKey(header: string): string {
  return header.toLowerCase().replace(/[\s_.]+/g, "");
}

/** Excel stores dates as days since 1899-12-30; text dates may be dd/mm/yyyy or yyyy-mm-dd. */
export function toIsoDate(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value) && value > 0 && value < 100_000) {
    const date = new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86_400_000);
    return date.toISOString().slice(0, 10);
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return "";
}

/** One spreadsheet row → raw member values (strings), by recognised column headers. */
export function memberFromSheetRow(row: Record<string, unknown>): Record<MemberField, string> {
  const byKey = new Map(Object.entries(row).map(([header, value]) => [headerKey(header), value]));
  const result = {} as Record<MemberField, string>;
  for (const field of MEMBER_FIELDS) {
    const header = HEADERS[field].find((name) => byKey.has(name));
    const value = header === undefined ? "" : byKey.get(header);
    result[field] = field === "date_of_birth" ? toIsoDate(value) : String(value ?? "").trim();
  }
  return result;
}

export interface ImportPlan {
  valid: MemberValues[];
  /** 1-based spreadsheet row numbers (header = row 1) that could not be read. */
  invalidRows: number[];
}

/** Checks every row of a sheet; rows without a name or with a broken email are reported. */
export function planImport(rows: Record<string, unknown>[]): ImportPlan {
  const valid: MemberValues[] = [];
  const invalidRows: number[] = [];
  rows.forEach((row, index) => {
    const parsed = memberSchema.safeParse(memberFromSheetRow(row));
    if (parsed.success) valid.push(parsed.data);
    else invalidRows.push(index + 2);
  });
  return { valid, invalidRows };
}

/** Columns of the downloadable import template, in order. */
export const IMPORT_TEMPLATE_HEADERS = [
  "Nama",
  "Email",
  "Telepon",
  "Organisasi",
  "Pekerjaan",
  "Tanggal Lahir",
  "Alamat",
  "Kota",
  "Catatan",
] as const;
