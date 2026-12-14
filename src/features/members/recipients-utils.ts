/** A serializable recipient row ready for Excel export. */
export interface ExportableRecipient {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  organization: string | null;
  job: string | null;
  dateOfBirth: string | null;
  city: string | null;
  address: string | null;
  notes: string | null;
  certificates: number;
  createdAt: string;
}

export interface RecipientExportLabels {
  name: string;
  email: string;
  phone: string;
  organization: string;
  job: string;
  birth: string;
  city: string;
  address: string;
  notes: string;
  certificates: string;
  added: string;
}

/** Build flat Excel rows with localized column headers for `XLSX.utils.json_to_sheet`. */
export function buildRecipientExportRows(
  rows: ExportableRecipient[],
  labels: RecipientExportLabels,
): Record<string, string | number>[] {
  return rows.map((row) => ({
    [labels.name]: row.name,
    [labels.email]: row.email ?? "",
    [labels.phone]: row.phone ?? "",
    [labels.organization]: row.organization ?? "",
    [labels.job]: row.job ?? "",
    [labels.birth]: row.dateOfBirth ?? "",
    [labels.city]: row.city ?? "",
    [labels.address]: row.address ?? "",
    [labels.notes]: row.notes ?? "",
    [labels.certificates]: row.certificates,
    [labels.added]: row.createdAt ? row.createdAt.slice(0, 10) : "",
  }));
}

/** Build a clean filename for recipient Excel exports. */
export function recipientExportFileName(
  orgSlug: string,
  suffix?: string,
  todayIso?: string,
): string {
  const safeSlug =
    orgSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "") || "organisasi";
  const safeSuffix = suffix
    ? `-${suffix
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, "-")
        .replace(/^-+|-+$/g, "")}`
    : "";
  const datePart = todayIso ?? new Date().toISOString().slice(0, 10);
  return `penerima-${safeSlug}${safeSuffix}-${datePart}.xlsx`;
}

/** Normalize a person's name for case- and spacing-insensitive duplicate detection. */
export function normalizeRecipientName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Normalize an email for case-insensitive duplicate detection. */
export function normalizeRecipientEmail(email: string | null | undefined): string | null {
  const trimmed = email?.trim().toLowerCase() ?? "";
  return trimmed || null;
}

export interface DuplicateCandidate {
  name: string;
  email?: string | null;
}

export interface ExistingRecipientSummary {
  id: string;
  name: string;
  email: string | null;
}

export interface DuplicateCheckSummary {
  /** Number of candidate rows whose email already exists (or repeats earlier in the batch). */
  emailDuplicates: number;
  /** Number of candidate rows whose email is new/blank but whose normalized name already exists. */
  nameDuplicates: number;
  /** Up to 5 distinct duplicate names for display in a warning notice. */
  sampleNames: string[];
}

/**
 * Inspect candidate recipients against existing org members (and within the batch itself).
 * Email collisions are tracked separately from name-only collisions so the UI can warn accurately.
 */
export function findDuplicateRecipients(
  candidates: DuplicateCandidate[],
  existing: ExistingRecipientSummary[],
  excludeId?: string,
): DuplicateCheckSummary {
  const existingEmails = new Set<string>();
  const existingNames = new Set<string>();

  for (const row of existing) {
    if (excludeId && row.id === excludeId) continue;
    const email = normalizeRecipientEmail(row.email);
    if (email) existingEmails.add(email);
    const name = normalizeRecipientName(row.name);
    if (name) existingNames.add(name);
  }

  const seenEmails = new Set<string>();
  let emailDuplicates = 0;
  let nameDuplicates = 0;
  const sampleNames: string[] = [];
  const sampleSeen = new Set<string>();

  const pushSample = (name: string) => {
    const key = normalizeRecipientName(name);
    if (!key || sampleSeen.has(key) || sampleNames.length >= 5) return;
    sampleSeen.add(key);
    sampleNames.push(name.trim());
  };

  for (const row of candidates) {
    const email = normalizeRecipientEmail(row.email);
    const name = normalizeRecipientName(row.name);

    if (email && (existingEmails.has(email) || seenEmails.has(email))) {
      emailDuplicates += 1;
      pushSample(row.name);
      continue;
    }
    if (email) seenEmails.add(email);

    if (name && existingNames.has(name)) {
      nameDuplicates += 1;
      pushSample(row.name);
    }
  }

  return { emailDuplicates, nameDuplicates, sampleNames };
}
