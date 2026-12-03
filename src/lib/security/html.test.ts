import { describe, expect, it } from "vitest";
import { escapeHtml, stripCrlf } from "./html";

describe("escapeHtml", () => {
  it("escapes every HTML-significant character", () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&</a>`)).toBe(
      "&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;",
    );
  });

  it("escapes & first so entities are not double-decoded", () => {
    expect(escapeHtml("&lt;")).toBe("&amp;lt;");
  });

  it("leaves plain text alone", () => {
    expect(escapeHtml("Budi Santoso")).toBe("Budi Santoso");
  });
});

describe("stripCrlf", () => {
  it("removes CR/LF so header injection is impossible", () => {
    expect(stripCrlf("Hello\r\nBcc: attacker@example.com")).toBe("Hello Bcc: attacker@example.com");
  });

  it("trims the result", () => {
    expect(stripCrlf("\n subject \r")).toBe("subject");
  });
});
