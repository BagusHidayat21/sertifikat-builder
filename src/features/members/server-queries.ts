import "server-only";

import { asRecord, relationCount } from "@/lib/supabase/relation";
import { searchPattern } from "@/lib/utils/list-params";
import type { RecipientRow } from "./server";

export const RECIPIENT_ROW_COLUMNS =
  "id, name, email, phone, organization, job, date_of_birth, address, city, notes, created_at, certificates(count)";

export function mapRecipientRow(raw: unknown): RecipientRow {
  const row = asRecord(raw) ?? {};
  return {
    id: row.id as string,
    name: row.name as string,
    email: (row.email as string | null) ?? null,
    phone: (row.phone as string | null) ?? null,
    organization: (row.organization as string | null) ?? null,
    job: (row.job as string | null) ?? null,
    dateOfBirth: (row.date_of_birth as string | null) ?? null,
    address: (row.address as string | null) ?? null,
    city: (row.city as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    createdAt: row.created_at as string,
    certificates: relationCount(row.certificates),
  };
}

export function recipientSearchOrFilter(q: string): string | null {
  const pattern = searchPattern(q);
  if (!pattern) return null;
  return `name.ilike.${pattern},email.ilike.${pattern},organization.ilike.${pattern},city.ilike.${pattern}`;
}
