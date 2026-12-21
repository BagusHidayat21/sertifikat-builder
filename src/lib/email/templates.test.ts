import { describe, expect, it } from "vitest";
import { escapeEmailHtml, renderCertificateEmail } from "./templates";

describe("email templates", () => {
  it("escapes HTML special characters", () => {
    expect(escapeEmailHtml(`<script>alert("x")</script> & 'y'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;",
    );
  });

  it("renders certificate email with escaped fields and verify link", () => {
    const html = renderCertificateEmail({
      recipientEmail: "user@example.com",
      recipientName: "Azzam <Dev>",
      certificateNo: "UBIG-001",
      certificateType: "Pelatihan",
      issueDate: "21 Des 2026",
      expiryDate: "21 Des 2027",
      verifyUrl: "https://certify.web.id/cek/UBIG-001",
      hasScoreAttachment: true,
    });

    expect(html).toContain("Halo Azzam &lt;Dev&gt;,");
    expect(html).toContain("https://certify.web.id/headerdark.png");
    expect(html).not.toContain("<Dev>");
    expect(html).toContain("UBIG-001");
    expect(html).toContain("https://certify.web.id/cek/UBIG-001");
    expect(html).toContain("Verifikasi sertifikat");
    expect(html).toContain("lembar nilai terlampir");
  });

  it("omits javascript: verify links", () => {
    const html = renderCertificateEmail({
      recipientEmail: "user@example.com",
      verifyUrl: "javascript:alert(1)",
    });

    expect(html).not.toContain("javascript:alert");
    expect(html).not.toContain("Verifikasi sertifikat");
  });
});
