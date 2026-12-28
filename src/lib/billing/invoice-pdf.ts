import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatDate, formatMoney, type CurrencyCode } from "@/lib/i18n/format";
import { deriveGatewayFeeMinor, MINOR_PER_CREDIT_MAP, minorToCreditUnits } from "./topup";

export interface InvoicePdfInput {
  invoiceNo: string;
  orderNo: string;
  issuedAt: string;
  paidAt?: string | null;
  tenantName: string;
  billingEmail?: string | null;
  countryCode?: string | null;
  taxId?: string | null;
  provider: string;
  currency: CurrencyCode;
  subtotalMinor: number;
  discountMinor: number;
  taxLabel?: string | null;
  taxMinor: number;
  gatewayFeeMinor?: number;
  totalMinor: number;
}

/** Keeps text safe for pdf-lib StandardFonts (WinAnsi encoding). */
function toWinAnsiSafe(value: string): string {
  return value.replace(/[^\x20-\x7E\xA0-\xFF]/g, "").trim();
}

function moneyLabel(minor: number, currency: CurrencyCode): string {
  const formatted = formatMoney(minor, currency, currency === "IDR" ? "id" : "en");
  const safe = toWinAnsiSafe(formatted);
  return safe || `${currency} ${minor}`;
}

function providerLabel(provider: string): string {
  const p = provider.toLowerCase();
  if (p === "midtrans") return "Midtrans";
  if (p === "paypal") return "PayPal";
  return "Manual Transfer";
}

function drawRightText(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  size: number,
  font: PDFFont,
  color: ReturnType<typeof rgb>,
) {
  const safe = toWinAnsiSafe(text);
  page.drawText(safe, {
    x: rightX - font.widthOfTextAtSize(safe, size),
    y,
    size,
    font,
    color,
  });
}

/**
 * Generates an enterprise-grade A4 Invoice & Receipt PDF modeled after
 * Claude / Anthropic / Stripe official billing receipts.
 */
export async function renderInvoicePdf(input: InvoicePdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.055, 0.165, 0.278); // #0E2A47
  const soft = rgb(0.29, 0.396, 0.502); // #4A6580
  const brand = rgb(0.059, 0.435, 0.82); // #0F6FD1
  const verified = rgb(0.043, 0.478, 0.329); // #0B7A54
  const verifiedBg = rgb(0.91, 0.97, 0.94);
  const line = rgb(0.851, 0.886, 0.925); // #D9E2EC
  const surface = rgb(0.957, 0.969, 0.984); // #F4F7FB

  const margin = 48;
  const rightX = width - margin;
  const contentWidth = width - margin * 2;
  const lang = input.currency === "IDR" ? "id" : "en";
  const receiptNo = input.invoiceNo.replace(/^INV-/, "RCP-");
  const dateOfIssue = toWinAnsiSafe(formatDate(new Date(input.issuedAt), { language: lang }));
  const datePaid = toWinAnsiSafe(
    formatDate(new Date(input.paidAt || input.issuedAt), { language: lang }),
  );
  const paymentMethod = providerLabel(input.provider);

  let y = height - margin;

  // 1. Top accent bar + Header
  page.drawRectangle({ x: 0, y: height - 6, width, height: 6, color: brand });

  page.drawText("CERTIFY", { x: margin, y: y - 16, size: 17, font: bold, color: brand });
  page.drawText("PT Universal Big Data · certify.web.id", {
    x: margin,
    y: y - 31,
    size: 8.5,
    font: regular,
    color: soft,
  });

  drawRightText(page, "Invoice & Receipt", rightX, y - 16, 17, bold, ink);
  const badgeW = 46;
  page.drawRectangle({ x: rightX - badgeW, y: y - 36, width: badgeW, height: 16, color: verifiedBg });
  page.drawText("PAID", { x: rightX - badgeW + 12, y: y - 31, size: 8, font: bold, color: verified });

  y -= 54;
  page.drawLine({ start: { x: margin, y }, end: { x: rightX, y }, thickness: 1, color: line });

  // 2. Two-column metadata: Bill to (left) | Invoice details (right)
  y -= 24;
  const rightColLabelX = margin + contentWidth * 0.52;
  page.drawText("BILL TO", { x: margin, y, size: 8, font: bold, color: soft });
  page.drawText("INVOICE DETAILS", { x: rightColLabelX, y, size: 8, font: bold, color: soft });

  let leftY = y - 16;
  page.drawText(toWinAnsiSafe(input.tenantName || "Organization"), {
    x: margin,
    y: leftY,
    size: 10.5,
    font: bold,
    color: ink,
  });
  if (input.billingEmail) {
    leftY -= 14;
    page.drawText(toWinAnsiSafe(input.billingEmail), {
      x: margin,
      y: leftY,
      size: 9,
      font: regular,
      color: soft,
    });
  }
  if (input.countryCode) {
    leftY -= 13;
    page.drawText(`Country: ${toWinAnsiSafe(input.countryCode.toUpperCase())}`, {
      x: margin,
      y: leftY,
      size: 9,
      font: regular,
      color: soft,
    });
  }
  if (input.taxId) {
    leftY -= 13;
    page.drawText(`Tax ID: ${toWinAnsiSafe(input.taxId)}`, {
      x: margin,
      y: leftY,
      size: 9,
      font: regular,
      color: soft,
    });
  }

  const metaRows: Array<[string, string]> = [
    ["Invoice number", input.invoiceNo],
    ["Receipt number", receiptNo],
    ["Order ID", input.orderNo],
    ["Date of issue", dateOfIssue],
    ["Date paid", datePaid],
    ["Payment method", paymentMethod],
  ];
  let rightY = y - 16;
  for (const [label, val] of metaRows) {
    page.drawText(label, { x: rightColLabelX, y: rightY, size: 8.5, font: regular, color: soft });
    drawRightText(page, val, rightX, rightY, 8.5, bold, ink);
    rightY -= 13;
  }

  y = Math.min(leftY, rightY) - 24;

  // 3. Headline callout
  const totalLabel = moneyLabel(input.totalMinor, input.currency);
  page.drawText(toWinAnsiSafe(`${totalLabel} paid on ${datePaid}`), {
    x: margin,
    y,
    size: 15,
    font: bold,
    color: ink,
  });

  // 4. 4-column Line Items table: Description | Qty | Unit price | Amount
  y -= 28;
  const colQtyRight = margin + contentWidth * 0.58;
  const colUnitRight = margin + contentWidth * 0.78;

  page.drawRectangle({ x: margin, y: y - 7, width: contentWidth, height: 24, color: surface });
  page.drawText("Description", { x: margin + 10, y: y + 1, size: 8.5, font: bold, color: soft });
  drawRightText(page, "Qty", colQtyRight, y + 1, 8.5, bold, soft);
  drawRightText(page, "Unit price", colUnitRight, y + 1, 8.5, bold, soft);
  drawRightText(page, "Amount", rightX - 10, y + 1, 8.5, bold, soft);

  const credits = minorToCreditUnits(input.subtotalMinor, input.currency);
  const creditsFormatted = new Intl.NumberFormat(lang === "id" ? "id-ID" : "en-US", {
    maximumFractionDigits: 2,
  }).format(credits);
  const unitMinor = MINOR_PER_CREDIT_MAP[input.currency] ?? MINOR_PER_CREDIT_MAP.USD;
  const qtyText = `${creditsFormatted} ${credits === 1 ? "credit" : "credits"}`;
  const unitText = moneyLabel(unitMinor, input.currency);
  const subtotalText = moneyLabel(input.subtotalMinor, input.currency);

  y -= 30;
  page.drawText("Certify Issuance Credits", {
    x: margin + 10,
    y,
    size: 10,
    font: bold,
    color: ink,
  });
  drawRightText(page, qtyText, colQtyRight, y, 9.5, regular, ink);
  drawRightText(page, unitText, colUnitRight, y, 9.5, regular, ink);
  drawRightText(page, subtotalText, rightX - 10, y, 9.5, bold, ink);

  y -= 13;
  page.drawText("100% credited to organization wallet (non-expiring)", {
    x: margin + 10,
    y,
    size: 8.5,
    font: regular,
    color: soft,
  });

  y -= 18;
  page.drawLine({ start: { x: margin, y }, end: { x: rightX, y }, thickness: 0.75, color: line });

  // 5. Right-aligned full price breakdown
  const sumLabelX = margin + contentWidth * 0.54;
  const netAfterDiscount = Math.max(0, input.subtotalMinor - input.discountMinor);

  const drawSummaryRow = (
    label: string,
    value: string,
    opts: { bold?: boolean; color?: ReturnType<typeof rgb>; size?: number } = {},
  ) => {
    y -= 18;
    const f = opts.bold ? bold : regular;
    const c = opts.color ?? (opts.bold ? ink : soft);
    const sz = opts.size ?? 9.5;
    page.drawText(toWinAnsiSafe(label), { x: sumLabelX, y, size: sz, font: f, color: c });
    drawRightText(page, value, rightX - 10, y, sz, f, opts.color ?? ink);
  };

  drawSummaryRow("Subtotal", subtotalText);
  if (input.discountMinor > 0) {
    drawSummaryRow("Discount", `-${moneyLabel(input.discountMinor, input.currency)}`, {
      color: verified,
    });
  }
  if (input.discountMinor > 0 || input.taxMinor > 0) {
    drawSummaryRow("Total excluding tax", moneyLabel(netAfterDiscount, input.currency));
  }
  drawSummaryRow(
    input.taxMinor > 0 ? input.taxLabel || "Tax" : "Tax (0%)",
    moneyLabel(input.taxMinor, input.currency),
  );
  const feeMinor =
    input.gatewayFeeMinor ??
    deriveGatewayFeeMinor(
      input.subtotalMinor,
      input.discountMinor,
      input.taxMinor,
      input.totalMinor,
    );
  if (feeMinor > 0) {
    drawSummaryRow("Payment processing fee", moneyLabel(feeMinor, input.currency));
  }

  y -= 10;
  page.drawLine({ start: { x: sumLabelX, y }, end: { x: rightX, y }, thickness: 0.75, color: line });
  drawSummaryRow("Total", totalLabel, { bold: true, size: 10.5 });
  drawSummaryRow("Amount paid", totalLabel, { bold: true, color: verified, size: 10.5 });
  drawSummaryRow("Amount due", moneyLabel(0, input.currency), { bold: false, size: 9.5 });

  // 6. Payment History table
  y -= 44;
  page.drawText("Payment history", { x: margin, y, size: 11, font: bold, color: ink });
  y -= 18;
  page.drawRectangle({ x: margin, y: y - 7, width: contentWidth, height: 22, color: surface });
  const histDateX = margin + contentWidth * 0.28;
  const histAmtX = margin + contentWidth * 0.56;
  page.drawText("Payment method", { x: margin + 10, y: y + 1, size: 8.5, font: bold, color: soft });
  page.drawText("Date", { x: histDateX, y: y + 1, size: 8.5, font: bold, color: soft });
  page.drawText("Amount paid", { x: histAmtX, y: y + 1, size: 8.5, font: bold, color: soft });
  drawRightText(page, "Receipt number", rightX - 10, y + 1, 8.5, bold, soft);

  y -= 24;
  page.drawText(paymentMethod, { x: margin + 10, y, size: 9.5, font: regular, color: ink });
  page.drawText(datePaid, { x: histDateX, y, size: 9.5, font: regular, color: ink });
  page.drawText(totalLabel, { x: histAmtX, y, size: 9.5, font: bold, color: ink });
  drawRightText(page, receiptNo, rightX - 10, y, 9, regular, soft);

  // 7. Footer
  page.drawLine({
    start: { x: margin, y: margin + 28 },
    end: { x: rightX, y: margin + 28 },
    thickness: 0.75,
    color: line,
  });
  page.drawText("Generated automatically by Certify · PT Universal Big Data · certify.web.id", {
    x: margin,
    y: margin + 12,
    size: 8.5,
    font: regular,
    color: soft,
  });
  drawRightText(page, "Page 1 of 1", rightX, margin + 12, 8.5, regular, soft);

  return doc.save();
}
