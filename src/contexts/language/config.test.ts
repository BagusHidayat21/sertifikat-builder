import { describe, expect, it } from "vitest";
import {
  DEFAULT_LANGUAGE,
  createTranslator,
  detectLanguageFromHeader,
  resolveLanguage,
} from "./config";
import { en } from "./translations/en";
import { id } from "./translations/id";

describe("resolveLanguage", () => {
  it("accepts supported languages", () => {
    expect(resolveLanguage("id")).toBe("id");
    expect(resolveLanguage("en")).toBe("en");
  });

  it("falls back to English for anything else", () => {
    expect(DEFAULT_LANGUAGE).toBe("en");
    expect(resolveLanguage(undefined)).toBe("en");
    expect(resolveLanguage("")).toBe("en");
    expect(resolveLanguage("fr")).toBe("en");
    expect(resolveLanguage("EN")).toBe("en");
  });
});

describe("detectLanguageFromHeader", () => {
  it("picks the first supported language from Accept-Language or falls back to en", () => {
    expect(detectLanguageFromHeader(undefined)).toBe("en");
    expect(detectLanguageFromHeader("id-ID,id;q=0.9,en-US;q=0.8")).toBe("id");
    expect(detectLanguageFromHeader("en-US,en;q=0.9,id;q=0.8")).toBe("en");
    expect(detectLanguageFromHeader("fr-FR,fr;q=0.9,id;q=0.7")).toBe("id");
    expect(detectLanguageFromHeader("ja-JP,ja;q=0.9")).toBe("en");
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
