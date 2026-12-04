import { describe, expect, it } from "vitest";
import { parsePastedTable } from "./paste-import";

describe("parsePastedTable", () => {
  it("reads cells copied from a spreadsheet (tabs, Windows line ends, trailing newline)", () => {
    const text = "Nama\tEmail\r\nAdi Purwanto\tadi@contoh.id\r\nBudi\t\r\n";
    expect(parsePastedTable(text)).toEqual([
      ["Nama", "Email"],
      ["Adi Purwanto", "adi@contoh.id"],
      ["Budi", ""],
    ]);
  });

  it("keeps quoted cells with line breaks, tabs and doubled quotes together", () => {
    const text = 'Nama\tCatatan\nAdi\t"baris satu\nbaris ""dua"""\nBudi\t"a\tb"';
    expect(parsePastedTable(text)).toEqual([
      ["Nama", "Catatan"],
      ["Adi", 'baris satu\nbaris "dua"'],
      ["Budi", "a\tb"],
    ]);
  });

  it("treats a list without tabs as one column, even with commas in names", () => {
    expect(parsePastedTable("Budi Santoso, S.Kom\nAni\n\n  Citra  \n")).toEqual([
      ["Budi Santoso, S.Kom"],
      ["Ani"],
      ["Citra"],
    ]);
  });

  it("splits on ; or , only when every line has the same number of fields", () => {
    expect(parsePastedTable("Nama;Nilai\nAdi;82,5\nBudi;90")).toEqual([
      ["Nama", "Nilai"],
      ["Adi", "82,5"],
      ["Budi", "90"],
    ]);
    expect(parsePastedTable("Nama,Email\nAdi,adi@contoh.id")).toEqual([
      ["Nama", "Email"],
      ["Adi", "adi@contoh.id"],
    ]);
  });

  it("pads short rows and drops blank ones", () => {
    expect(parsePastedTable("a\tb\tc\n\t\t\nd")).toEqual([
      ["a", "b", "c"],
      ["d", "", ""],
    ]);
  });

  it("returns nothing for empty text", () => {
    expect(parsePastedTable("  \n \n")).toEqual([]);
  });
});
