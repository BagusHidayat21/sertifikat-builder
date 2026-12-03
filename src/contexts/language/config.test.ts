import { describe, expect, it } from "vitest";
import { DEFAULT_LANGUAGE, createTranslator, resolveLanguage } from "./config";
import { en } from "./translations/en";
import { id } from "./translations/id";

describe("resolveLanguage", () => {
  it("accepts supported languages", () => {
    expect(resolveLanguage("id")).toBe("id");
    expect(resolveLanguage("en")).toBe("en");
  });

  it("falls back to Indonesian for anything else", () => {
    expect(DEFAULT_LANGUAGE).toBe("id");
    expect(resolveLanguage(undefined)).toBe("id");
    expect(resolveLanguage("")).toBe("id");
    expect(resolveLanguage("fr")).toBe("id");
    expect(resolveLanguage("EN")).toBe("id");
  });
});

describe("createTranslator", () => {
  it("returns the text for the chosen language", () => {
    expect(createTranslator("id")("common.tryAgain")).toBe(id["common.tryAgain"]);
    expect(createTranslator("en")("common.tryAgain")).toBe(en["common.tryAgain"]);
  });

  it("fills placeholders and keeps unknown ones visible", () => {
    const t = createTranslator("en");
    expect(t("wizardGenerate.summaryTemplateFieldsCount", { count: 3 })).toBe(
      en["wizardGenerate.summaryTemplateFieldsCount"].replace("{count}", "3"),
    );
    expect(t("wizardGenerate.summaryTemplateFieldsCount", { other: 1 })).toContain("{count}");
  });
});

describe("dictionaries", () => {
  it("have the same keys and no empty text", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(id).sort());
    for (const [key, value] of [...Object.entries(id), ...Object.entries(en)]) {
      expect(value.trim(), key).not.toBe("");
    }
  });
});
