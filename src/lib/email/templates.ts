/**
 * Branded HTML email templates matching docs/DESIGN_SYSTEM.md and using the real
 * repository logo asset (`public/headerdark.png`, 1174x396).
 * Pure table layout + inline CSS + HTML bgcolor attributes for Gmail (Web, iOS, Android) & Outlook.
 */

const FONT =
  "'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace";

export function escapeEmailHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch] ?? ch,
  );
}

function safeHref(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export interface CertificateEmailInput {
  recipientEmail: string;
  recipientName?: string;
  certificateNo?: string;
  certificateType?: string;
  issueDate?: string;
  expiryDate?: string;
  customMessage?: string;
  verifyUrl?: string;
  siteUrl?: string;
  hasScoreAttachment?: boolean;
}

export function renderCertificateEmail(input: CertificateEmailInput): string {
  const recipientName = input.recipientName?.trim() || "";
  const greeting = recipientName
    ? `Halo ${escapeEmailHtml(recipientName)},`
    : `Halo ${escapeEmailHtml(input.recipientEmail)},`;

  const certNo = input.certificateNo?.trim() || "";
  const certType = input.certificateType?.trim() || "Sertifikat Digital";
  const issueDate = input.issueDate?.trim() || "";
  const expiryDate = input.expiryDate?.trim() || "Seumur hidup";
  const verifyHref = safeHref(input.verifyUrl);
  const baseUrl = safeHref(input.siteUrl)?.replace(/\/+$/, "") || "https://certify.web.id";
  const logoUrl = `${baseUrl}/headerdark.png`;

  const customMessage = input.customMessage?.trim()
    ? `<p style="margin:0 0 20px 0;font-family:${FONT};font-size:15px;line-height:1.65;color:#4A6580;white-space:pre-line;">${escapeEmailHtml(input.customMessage.trim())}</p>`
    : `<p style="margin:0 0 20px 0;font-family:${FONT};font-size:15px;line-height:1.65;color:#4A6580;">Sertifikat digital Anda telah diterbitkan dan terlampir pada email ini. Simpan email ini atau gunakan tautan verifikasi di bawah untuk keperluan CV maupun lamaran.</p>`;

  const detailRows: Array<{ label: string; value: string; mono?: boolean }> = [
    ...(certNo ? [{ label: "Nomor sertifikat", value: certNo, mono: true }] : []),
    ...(recipientName ? [{ label: "Penerima", value: recipientName }] : []),
    { label: "Jenis", value: certType },
    ...(issueDate ? [{ label: "Tanggal terbit", value: issueDate }] : []),
    { label: "Masa berlaku", value: expiryDate },
  ];

  const rowsHtml = detailRows
    .map(
      (row, idx) => `
        <tr>
          <td width="38%" bgcolor="#F4F7FB" style="background-color:#F4F7FB;padding:10px 14px;font-family:${FONT};font-size:13px;color:#4A6580;${idx > 0 ? "border-top:1px solid #D9E2EC;" : ""}">
            ${escapeEmailHtml(row.label)}
          </td>
          <td style="padding:10px 14px;font-family:${row.mono ? MONO : FONT};font-size:13px;font-weight:600;color:#0E2A47;${row.mono ? "letter-spacing:0.02em;" : ""}${idx > 0 ? "border-top:1px solid #D9E2EC;" : ""}">
            ${escapeEmailHtml(row.value)}
          </td>
        </tr>`,
    )
    .join("");

  const verifyButtonHtml = verifyHref
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 18px 0;">
        <tr>
          <td align="center" bgcolor="#0F6FD1" style="background-color:#0F6FD1;border-radius:10px;">
            <!--[if mso]>
            <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${escapeEmailHtml(verifyHref)}" style="height:44px;v-text-anchor:middle;width:220px;" arcsize="22%" stroke="f" fillcolor="#0F6FD1">
              <w:anchorlock/>
              <center style="color:#FFFFFF;font-family:Arial,sans-serif;font-size:14px;font-weight:bold;">Verifikasi sertifikat</center>
            </v:roundrect>
            <![endif]-->
            <!--[if !mso]><!-->
            <a href="${escapeEmailHtml(verifyHref)}" target="_blank" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">
              Verifikasi sertifikat
            </a>
            <!--<![endif]-->
          </td>
        </tr>
      </table>`
    : "";

  const verifyFallbackHtml = verifyHref
    ? `
      <p style="margin:0 0 18px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:#4A6580;">
        Tautan verifikasi: <a href="${escapeEmailHtml(verifyHref)}" target="_blank" style="color:#0F6FD1;word-break:break-all;text-decoration:underline;">${escapeEmailHtml(verifyHref)}</a>
      </p>`
    : "";

  const attachmentNote = input.hasScoreAttachment
    ? "File sertifikat dan lembar nilai terlampir pada email ini."
    : "File sertifikat terlampir pada email ini.";

  const preheader = certNo
    ? `Sertifikat digital ${certNo} telah diterbitkan untuk Anda.`
    : "Sertifikat digital Anda telah diterbitkan dan terlampir pada email ini.";

  return `<!doctype html>
<html lang="id" xmlns="http://www.w3.org/1999/xhtml">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="x-apple-disable-message-reformatting" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>Sertifikat Digital${certNo ? ` #${escapeEmailHtml(certNo)}` : ""}</title>
    <style type="text/css">
      @media only screen and (max-width: 600px) {
        .email-container { width: 100% !important; }
        .px-main { padding-left: 22px !important; padding-right: 22px !important; }
      }
    </style>
  </head>
  <body bgcolor="#F4F7FB" style="margin:0;padding:0;background-color:#F4F7FB;font-family:${FONT};color:#0E2A47;-webkit-font-smoothing:antialiased;-ms-text-size-adjust:100%;-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#F4F7FB;">
      ${escapeEmailHtml(preheader)}&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;
    </div>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#F4F7FB" style="background-color:#F4F7FB;">
      <tr>
        <td align="center" style="padding:36px 12px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="540" class="email-container" style="width:100%;max-width:540px;background-color:#FFFFFF;border:1px solid #D9E2EC;border-radius:12px;overflow:hidden;">
            <tr>
              <td bgcolor="#0F6FD1" style="height:3px;background-color:#0F6FD1;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td class="px-main" style="padding:26px 36px 20px 36px;border-bottom:1px solid #E8EEF5;">
                <a href="${escapeEmailHtml(baseUrl)}" target="_blank" style="text-decoration:none;">
                  <img src="${escapeEmailHtml(logoUrl)}" width="95" height="32" alt="Certify" style="display:block;border:0;outline:none;text-decoration:none;width:95px;height:32px;" />
                </a>
              </td>
            </tr>
            <tr>
              <td class="px-main" style="padding:28px 36px 30px 36px;">
                <h1 style="margin:0 0 14px 0;font-family:${FONT};font-size:21px;line-height:1.3;font-weight:700;color:#0E2A47;letter-spacing:-0.015em;">
                  ${greeting}
                </h1>
                ${customMessage}
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #D9E2EC;border-radius:8px;overflow:hidden;">
                  ${rowsHtml}
                </table>
                ${verifyButtonHtml}
                ${verifyFallbackHtml}
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-top:1px solid #E8EEF5;margin-top:4px;">
                  <tr>
                    <td style="padding-top:16px;font-family:${FONT};font-size:13px;line-height:1.6;color:#4A6580;">
                      ${escapeEmailHtml(attachmentNote)}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="540" class="email-container" style="width:100%;max-width:540px;">
            <tr>
              <td class="px-main" style="padding:18px 36px 0 36px;font-family:${FONT};font-size:12px;line-height:1.6;color:#627D98;">
                Email otomatis dari <a href="${escapeEmailHtml(baseUrl)}" target="_blank" style="color:#4A6580;text-decoration:none;font-weight:600;">Certify</a>. Mohon tidak membalas email ini.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
