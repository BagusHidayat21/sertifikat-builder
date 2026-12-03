import { describe, expect, it } from "vitest";
import {
  extractVariables,
  hasVariables,
  isValidVariableName,
  replaceVariables,
  replaceVariablesInRichText,
} from "./variable-parser";
import type { RichText } from "@/types/rich-text";

describe("extractVariables", () => {
  it("returns unique variable names in order", () => {
    expect(extractVariables("{name} got {score}, well done {name}")).toEqual(["name", "score"]);
  });

  it("returns an empty list without variables", () => {
    expect(extractVariables("no variables")).toEqual([]);
    expect(hasVariables("no variables")).toBe(false);
  });
});

describe("replaceVariables", () => {
  it("matches keys case-insensitively and trims values", () => {
    expect(replaceVariables("Nama: {NAMA}", { nama: "  Budi  " })).toBe("Nama: Budi");
  });

  it("never prints a raw {VARIABLE} for missing data", () => {
    expect(replaceVariables("Hi {name}!", {})).toBe("Hi !");
    expect(replaceVariables("Hi {name}!", { name: "   " }, "-")).toBe("Hi -!");
  });
});

describe("replaceVariablesInRichText", () => {
  it("keeps formatting and drops spans that become empty", () => {
    const rich: RichText = [
      { text: "Name: ", fontWeight: "normal" },
      { text: "{name}", fontWeight: "bold" },
      { text: "{missing}", fontStyle: "italic" },
    ];

    const out = replaceVariablesInRichText(rich, { name: "Budi" });

    expect(out).toHaveLength(2);
    expect(out[1]).toMatchObject({ text: "Budi", fontWeight: "bold" });
  });

  it("does not mutate the input", () => {
    const rich: RichText = [{ text: "{name}" }];
    replaceVariablesInRichText(rich, { name: "Budi" });
    expect(rich[0].text).toBe("{name}");
  });
});

describe("isValidVariableName", () => {
  it("accepts word characters only", () => {
    expect(isValidVariableName("nama_peserta")).toBe(true);
    expect(isValidVariableName("nama peserta")).toBe(false);
  });
});
