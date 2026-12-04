import { describe, expect, it, vi } from "vitest";

// issue-plan reaches the browser Supabase client through numbering; nothing here queries it.
vi.mock("@/lib/supabase/client", () => ({ supabaseClient: {} }));

import type { ExcelTarget } from "./issue-plan";
import { looksLikeHeader, readPaste, sheetFromCells, startingMapping } from "./paste-sheet";

const targets: ExcelTarget[] = [
  { id: "name", label: "Nama", required: true },
  { id: "institusi", label: "Institusi", required: true },
  { id: "email", label: "Email", required: false },
];
const untitled = (n: number) => `Kolom ${n}`;

describe("looksLikeHeader", () => {
  it("recognises titles of the values the template asks for", () => {
    expect(looksLikeHeader(["Nama", "Email"], targets)).toBe(true);
    expect(looksLikeHeader(["nama lengkap", "asal sekolah"], targets)).toBe(true);
  });

  it("does not take a row of people's data for titles", () => {
    expect(looksLikeHeader(["Adi Purwanto", "SMKN 4 Malang", "adi@contoh.id"], targets)).toBe(
      false,
    );
    expect(looksLikeHeader(["", ""], targets)).toBe(false);
  });
});

describe("sheetFromCells", () => {
  it("names columns from the header and numbers the rows after it", () => {
    const sheet = sheetFromCells(
      [
        ["Nama", "", "Nama"],
        ["Adi", "x", "y"],
      ],
      true,
      untitled,
    );
    expect(sheet.columns).toEqual(["Nama", "Kolom 2", "Kolom 3"]);
    expect(sheet.rows).toEqual([{ Nama: "Adi", "Kolom 2": "x", "Kolom 3": "y" }]);
    expect(sheet.firstRow).toBe(2);
  });

  it("keeps every line as a row when there is no header", () => {
    const sheet = sheetFromCells([["Adi"], ["Budi"]], false, untitled);
    expect(sheet.columns).toEqual(["Kolom 1"]);
    expect(sheet.rows).toEqual([{ "Kolom 1": "Adi" }, { "Kolom 1": "Budi" }]);
    expect(sheet.firstRow).toBe(1);
  });
});

describe("startingMapping", () => {
  it("matches titled columns by name", () => {
    const sheet = sheetFromCells(
      [
        ["Email", "Nama"],
        ["a@b.id", "Adi"],
      ],
      true,
      untitled,
    );
    expect(startingMapping(sheet, targets, true)).toEqual({ email: "Email", name: "Nama" });
  });

  it("matches untitled columns in order, and an all-email column to the email", () => {
    const sheet = sheetFromCells(
      [
        ["Adi", "adi@contoh.id", "SMKN 4"],
        ["Budi", "budi@contoh.id", "SMKN 1"],
      ],
      false,
      untitled,
    );
    expect(startingMapping(sheet, targets, false)).toEqual({
      name: "Kolom 1",
      institusi: "Kolom 3",
      email: "Kolom 2",
    });
  });
});

describe("readPaste", () => {
  it("detects the title line unless the person decided", () => {
    const text = "Nama\tEmail\nAdi\tadi@contoh.id";
    expect(readPaste(text, null, targets, untitled).hasHeader).toBe(true);
    const forced = readPaste(text, false, targets, untitled);
    expect(forced.hasHeader).toBe(false);
    expect(forced.sheet?.rows).toHaveLength(2);
  });

  it("reads a plain list of names as one column without titles", () => {
    const result = readPaste("Adi Purwanto\nBudi Santoso, S.Kom\n", null, targets, untitled);
    expect(result.hasHeader).toBe(false);
    expect(result.sheet?.rows).toEqual([
      { "Kolom 1": "Adi Purwanto" },
      { "Kolom 1": "Budi Santoso, S.Kom" },
    ]);
  });

  it("gives no sheet for blank text or a header without rows", () => {
    expect(readPaste("  \n", null, targets, untitled).sheet).toBeNull();
    expect(readPaste("Nama\tEmail", true, targets, untitled).sheet).toBeNull();
  });
});
