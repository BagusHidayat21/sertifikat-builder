"use server";

import { z } from "zod";
import { saveIssuedRecipients } from "@/features/members";
import { organizationForAction } from "@/lib/auth/session";
import { checkRows, resolveRowSelection, rowsAt } from "./row-range";

const MAX_SHEET_ROWS = 2000;
const RECIPIENT_COLUMNS = ["name", "email", "organization", "phone", "job", "address", "city"];

const selectionSchema = z.object({
  mode: z.enum(["all", "range", "pick"]),
  from: z.string().max(32),
  to: z.string().max(32),
  pick: z.string().max(2000),
});

const targetSchema = z.object({
  id: z.string().min(1).max(100),
  label: z.string().max(200),
  required: z.boolean(),
  date: z.boolean().optional(),
});

const prepareSchema = z.object({
  rows: z.array(z.record(z.string(), z.string())).min(1).max(MAX_SHEET_ROWS),
  selection: selectionSchema,
  mapping: z.record(z.string(), z.string()),
  targets: z.array(targetSchema).max(200),
  firstRow: z.number().int().min(1).max(10).default(2),
});

export interface PrepareSheetIssuanceResult {
  ok: boolean;
  error?: "forbidden" | "invalidInput" | "invalidSelection" | "rowProblems";
  /** Validated 1-based data row numbers chosen on the server. */
  indices: number[];
  /** Server-filtered raw sheet rows corresponding to `indices`. */
  rows: Record<string, string>[];
  /** Saved/matched member IDs aligned with `rows`, or empty if member persistence skipped. */
  memberIds: Array<string | null>;
  recipientsSaved: boolean;
}

/**
 * Re-validates the chosen row selection (all / contiguous range / specific comma-separated picks)
 * on the server, filters the sheet rows server-side, checks the filtered rows for blocking data
 * problems, and persists only the chosen recipients for the active organization.
 */
export async function prepareSheetIssuance(
  slug: string,
  input: unknown,
): Promise<PrepareSheetIssuanceResult> {
  const organization = await organizationForAction(slug);
  if (!organization) {
    return {
      ok: false,
      error: "forbidden",
      indices: [],
      rows: [],
      memberIds: [],
      recipientsSaved: false,
    };
  }

  const parsed = prepareSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "invalidInput",
      indices: [],
      rows: [],
      memberIds: [],
      recipientsSaved: false,
    };
  }

  const { rows, selection, mapping, targets, firstRow } = parsed.data;
  const resolved = resolveRowSelection(selection, rows.length);
  if (!resolved.ok) {
    return {
      ok: false,
      error: "invalidSelection",
      indices: [],
      rows: [],
      memberIds: [],
      recipientsSaved: false,
    };
  }

  const chosenRows = rowsAt(rows, resolved.indices);
  const problems = checkRows(chosenRows, mapping, targets, firstRow, resolved.indices);
  if (problems.length > 0) {
    return {
      ok: false,
      error: "rowProblems",
      indices: resolved.indices,
      rows: [],
      memberIds: [],
      recipientsSaved: false,
    };
  }

  // Persist only the server-validated, server-filtered rows as organization recipients.
  const recipientPayload = chosenRows.map((row) =>
    Object.fromEntries(
      RECIPIENT_COLUMNS.map((column) => {
        const mappedCol = mapping[column];
        const raw = mappedCol ? row[mappedCol] : row[column];
        return [column, String(raw ?? "")];
      }),
    ),
  );

  let memberIds: Array<string | null> = chosenRows.map(() => null);
  let recipientsSaved = false;
  try {
    const saved = await saveIssuedRecipients(slug, recipientPayload);
    if (saved.ok) {
      memberIds = saved.ids;
      recipientsSaved = true;
    }
  } catch (err) {
    console.error("[certificates] prepareSheetIssuance recipient save failed:", err);
  }

  return {
    ok: true,
    indices: resolved.indices,
    rows: chosenRows,
    memberIds,
    recipientsSaved,
  };
}
