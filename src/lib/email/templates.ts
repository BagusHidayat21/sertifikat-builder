/**
 * Branded HTML email templates matching docs/DESIGN_SYSTEM.md and using the real
 * repository logo asset (`public/headerdark.png`, 1174x396).
 * Pure table layout + inline CSS + HTML bgcolor attributes for Gmail (Web, iOS, Android) & Outlook.
 */

import { escapeHtml } from "@/lib/security/html";

const FONT =
  "'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace";

export const escapeEmailHtml = escapeHtml;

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

export interface TopupReceiptEmailInput {
  tenantName: string;
  invoiceNo: string;
  receiptNo: string;
  paidDateLabel: string;
  creditsQtyLabel: string;
  unitPriceLabel: string;
  subtotalLabel: string;
  discountLabel?: string | null;
  taxLabel?: string | null;
  taxAmountLabel?: string | null;
  gatewayFeeLabel?: string | null;
  totalLabel: string;
  amountDueLabel: string;
  creditsAddedLabel: string;
  balanceLabel: string;
  providerLabel: string;
  billingUrl?: string;
  siteUrl?: string;
}

export function renderTopupReceiptEmail(input: TopupReceiptEmailInput): string {
  const baseUrl = safeHref(input.siteUrl)?.replace(/\/+$/, "") || "https://certify.web.id";
  const logoUrl = `${baseUrl}/headerdark.png`;
  const billingHref = safeHref(input.billingUrl);

  const metaRows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: "Receipt number", value: input.receiptNo, mono: true },
    { label: "Invoice number", value: input.invoiceNo, mono: true },
    { label: "Organization", value: input.tenantName },
    { label: "Payment method", value: input.providerLabel },
  ];

  const metaRowsHtml = metaRows
    .map(
      (row, idx) => `
        <tr>
          <td width="42%" style="padding:7px 14px;font-family:${FONT};font-size:12.5px;color:#4A6580;${idx > 0 ? "border-top:1px solid #E8EEF5;" : ""}">
            ${escapeEmailHtml(row.label)}
          </td>
          <td align="right" style="padding:7px 14px;font-family:${row.mono ? MONO : FONT};font-size:12.5px;font-weight:600;color:#0E2A47;${idx > 0 ? "border-top:1px solid #E8EEF5;" : ""}">
            ${escapeEmailHtml(row.value)}
          </td>
        </tr>`,
    )
    .join("");

  const summaryRow = (
    label: string,
    value: string,
    opts: { bold?: boolean; color?: string; borderTop?: boolean; bg?: string } = {},
  ) => `
    <tr>
      <td ${opts.bg ? `bgcolor="${opts.bg}"` : ""} style="${opts.bg ? `background-color:${opts.bg};` : ""}padding:9px 14px;font-family:${FONT};font-size:${opts.bold ? "13.5px" : "13px"};font-weight:${opts.bold ? "700" : "400"};color:${opts.color || (opts.bold ? "#0E2A47" : "#4A6580")};${opts.borderTop ? "border-top:1px solid #D9E2EC;" : ""}">
        ${escapeEmailHtml(label)}
      </td>
      <td align="right" ${opts.bg ? `bgcolor="${opts.bg}"` : ""} style="${opts.bg ? `background-color:${opts.bg};` : ""}padding:9px 14px;font-family:${FONT};font-size:${opts.bold ? "13.5px" : "13px"};font-weight:${opts.bold ? "700" : "600"};color:${opts.color || "#0E2A47"};${opts.borderTop ? "border-top:1px solid #D9E2EC;" : ""}">
        ${escapeEmailHtml(value)}
      </td>
    </tr>`;

  const buttonHtml = billingHref
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 8px 0;">
        <tr>
          <td align="center" bgcolor="#0F6FD1" style="background-color:#0F6FD1;border-radius:10px;">
            <a href="${escapeEmailHtml(billingHref)}" target="_blank" style="display:inline-block;padding:11px 22px;font-family:${FONT};font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;">
              Buka Billing
            </a>
          </td>
        </tr>
      </table>`
    : "";

  return `<!DOCTYPE html>
<html lang="id">
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
  <body style="margin:0;padding:0;background-color:#F4F7FB;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#F4F7FB" style="background-color:#F4F7FB;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" style="width:100%;max-width:560px;background-color:#FFFFFF;border:1px solid #D9E2EC;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:24px 32px;border-bottom:1px solid #E8EEF5;">
                <img src="${escapeEmailHtml(logoUrl)}" alt="Certify" width="124" style="display:block;border:0;height:auto;" />
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;">
                <p style="margin:0 0 6px 0;font-family:${FONT};font-size:13px;font-weight:600;color:#4A6580;">
                  Receipt from Certify
                </p>
                <h1 style="margin:0 0 4px 0;font-family:${FONT};font-size:28px;line-height:1.2;color:#0E2A47;">
                  ${escapeEmailHtml(input.totalLabel)}
                </h1>
                <p style="margin:0 0 22px 0;font-family:${FONT};font-size:13px;color:#0B7A54;font-weight:600;">
                  Paid on ${escapeEmailHtml(input.paidDateLabel)}
                </p>

                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#F4F7FB" style="background-color:#F4F7FB;border:1px solid #E8EEF5;border-radius:10px;margin-bottom:18px;">
                  ${metaRowsHtml}
                </table>

                <p style="margin:0 0 8px 0;font-family:${FONT};font-size:11.5px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:#4A6580;">
                  Summary
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #D9E2EC;border-radius:10px;overflow:hidden;margin-bottom:16px;">
                  ${summaryRow(`Certify Credits (${input.creditsQtyLabel} × ${input.unitPriceLabel})`, input.subtotalLabel)}
                  ${summaryRow("Subtotal", input.subtotalLabel, { borderTop: true })}
                  ${input.discountLabel ? summaryRow("Discount", input.discountLabel, { color: "#0B7A54", borderTop: true }) : ""}
                  ${summaryRow(input.taxLabel || "Tax (0%)", input.taxAmountLabel || input.amountDueLabel, { borderTop: true })}
                  ${input.gatewayFeeLabel ? summaryRow("Payment processing fee", input.gatewayFeeLabel, { borderTop: true }) : ""}
                  ${summaryRow("Total paid", input.totalLabel, { bold: true, borderTop: true, bg: "#F4F7FB" })}
                  ${summaryRow("Amount due", input.amountDueLabel, { borderTop: true })}
                </table>

                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #D9E2EC;border-radius:10px;overflow:hidden;">
                  ${summaryRow("Credits added", input.creditsAddedLabel, { color: "#0B7A54" })}
                  ${summaryRow("New balance", input.balanceLabel, { bold: true, borderTop: true })}
                </table>

                ${buttonHtml}
                <p style="margin:8px 0 0 0;font-family:${FONT};font-size:12.5px;line-height:1.5;color:#4A6580;">
                  File Invoice &amp; Receipt PDF lengkap terlampir pada email ini.
                </p>
              </td>
            </tr>
          </table>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" style="width:100%;max-width:560px;">
            <tr>
              <td style="padding:16px 32px 0 32px;font-family:${FONT};font-size:12px;color:#627D98;">
                PT Universal Big Data · certify.web.id
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export interface RetentionReminderEmailInput {
  tenantName: string;
  stage: "90d" | "30d" | "7d" | "expired";
  certificateCount: number;
  actionUrl: string;
  siteUrl: string;
}

/** Branded reminder email for certificate 10-year storage retention thresholds. */
export function renderRetentionReminderEmail(input: RetentionReminderEmailInput): {
  subject: string;
  html: string;
  text: string;
} {
  const safeActionHref = safeHref(input.actionUrl);
  const baseUrl = safeHref(input.siteUrl)?.replace(/\/+$/, "") || "https://certify.web.id";
  const logoUrl = `${baseUrl}/headerdark.png`;
  const heading =
    input.stage === "expired"
      ? "Certificate storage retention expired"
      : `Certificate storage expires in ${input.stage}`;
  const subject = `[Certify] ${heading} (${input.certificateCount})`;
  const message = `${input.certificateCount} certificate(s) in ${input.tenantName} reached the ${input.stage} storage retention notice. Renew for another 10 years to keep files active.`;
  const buttonHtml = safeActionHref
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0 0;"><tr><td align="center" bgcolor="#0F6FD1" style="background-color:#0F6FD1;border-radius:10px;"><a href="${escapeEmailHtml(safeActionHref)}" target="_blank" style="display:inline-block;padding:11px 22px;font-family:${FONT};font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;">Review certificates</a></td></tr></table>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
  <body style="margin:0;padding:0;background-color:#F4F7FB;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#F4F7FB" style="background-color:#F4F7FB;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" style="width:100%;max-width:560px;background-color:#FFFFFF;border:1px solid #D9E2EC;border-radius:16px;overflow:hidden;">
          <tr><td style="padding:24px 32px;border-bottom:1px solid #E8EEF5;"><img src="${escapeEmailHtml(logoUrl)}" alt="Certify" width="124" style="display:block;border:0;height:auto;" /></td></tr>
          <tr><td style="padding:28px 32px;">
            <h1 style="margin:0 0 12px 0;font-family:${FONT};font-size:20px;line-height:1.3;color:#0E2A47;">${escapeEmailHtml(heading)}</h1>
            <p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.6;color:#334E68;">${escapeEmailHtml(message)}</p>
            ${buttonHtml}
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  return {
    subject,
    html,
    text: `${heading}\n\n${message}${safeActionHref ? `\n\n${safeActionHref}` : ""}`,
  };
}
