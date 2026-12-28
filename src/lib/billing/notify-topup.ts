import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { renderInvoicePdf } from "@/lib/billing/invoice-pdf";
import {
  deriveGatewayFeeMinor,
  formatCreditUnits,
  MINOR_PER_CREDIT_MAP,
  normalizeCurrencyCode,
} from "@/lib/billing/topup";
import { renderTopupReceiptEmail } from "@/lib/email/templates";
import { formatDate, formatMoney } from "@/lib/i18n/format";
import { stripCrlf } from "@/lib/security/html";
import { getSiteUrl } from "@/lib/utils/site-url";

interface NotifyTopupInput {
  invoiceNo: string;
  tenantId: string;
  balanceAfterMinor: number;
}

/**
 * Sends a branded top-up receipt email with the generated Invoice PDF attached.
 * Safe/non-fatal: returns silently if SMTP is unset or email delivery fails.
 */
export async function sendTopupReceiptNotification(
  admin: SupabaseClient,
  input: NotifyTopupInput,
): Promise<void> {
  const [{ data: invoice }, { data: tenant }] = await Promise.all([
    admin
      .from("invoices")
      .select(
        "invoice_no, billing_snapshot, currency, subtotal_minor, discount_minor, tax_label, tax_minor, total_minor, issued_at",
      )
      .eq("invoice_no", input.invoiceNo)
      .maybeSingle(),
    admin
      .from("tenants")
      .select("slug, name, billing_email, owner_user_id")
      .eq("id", input.tenantId)
      .maybeSingle(),
  ]);

  if (!invoice || !tenant) return;

  const currency = normalizeCurrencyCode(String(invoice.currency));
  const lang = currency === "IDR" ? "id" : "en";
  const subtotalMinor = Number(invoice.subtotal_minor ?? 0);

  // Always create best-effort in-app notifications even when SMTP is not configured.
  try {
    const { data: owners } = await admin
      .from("tenant_members")
      .select("user_id")
      .eq("tenant_id", input.tenantId)
      .eq("role", "owner")
      .eq("status", "active");
    const ownerIds = new Set<string>(
      (owners ?? []).map((row) => String(row.user_id)).filter(Boolean),
    );
    if (tenant.owner_user_id) ownerIds.add(String(tenant.owner_user_id));
    if (ownerIds.size > 0) {
      const creditsAdded = formatCreditUnits(subtotalMinor, currency, lang);
      await admin.from("notifications").insert(
        [...ownerIds].map((userId) => ({
          tenant_id: input.tenantId,
          user_id: userId,
          type: "topup_paid",
          title: lang === "id" ? "Top-up berhasil" : "Top-up completed",
          body:
            lang === "id"
              ? `+${creditsAdded} ditambahkan (${invoice.invoice_no}).`
              : `+${creditsAdded} added (${invoice.invoice_no}).`,
          action_url: `/org/${tenant.slug}/billing`,
          metadata: { invoice_no: invoice.invoice_no },
        })),
      );
    }
  } catch (notifErr) {
    console.error("[billing/notify] in-app notification insert failed:", notifErr);
  }

  const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  const useEthereal = /^true$/i.test(process.env.ETHEREAL || "");
  if (!hasSmtp && !useEthereal) {
    console.info("[billing/notify] SMTP not configured; skipping receipt email for", input.invoiceNo);
    return;
  }

  let toEmail = (tenant.billing_email as string | null)?.trim() || "";
  if (!toEmail && tenant.owner_user_id) {
    const { data: owner } = await admin
      .from("profiles")
      .select("email")
      .eq("id", tenant.owner_user_id)
      .maybeSingle();
    toEmail = (owner?.email as string | null)?.trim() || "";
  }
  if (!toEmail) return;

  const snapshot = (invoice.billing_snapshot ?? {}) as {
    tenant_name?: string;
    tax_id?: string | null;
    country_code?: string | null;
    provider?: string;
  };
  const orderNo = invoice.invoice_no.replace(/^INV-/, "");
  const receiptNo = invoice.invoice_no.replace(/^INV-/, "RCP-");
  const provider =
    snapshot.provider === "midtrans"
      ? "Midtrans"
      : snapshot.provider === "paypal"
        ? "PayPal"
        : "Manual Transfer";
  const discountMinor = Number(invoice.discount_minor ?? 0);
  const taxMinor = Number(invoice.tax_minor ?? 0);
  const totalMinor = Number(invoice.total_minor ?? 0);
  const gatewayFeeMinor = deriveGatewayFeeMinor(subtotalMinor, discountMinor, taxMinor, totalMinor);
  const unitMinor = MINOR_PER_CREDIT_MAP[currency] ?? MINOR_PER_CREDIT_MAP.USD;

  const pdfBytes = await renderInvoicePdf({
    invoiceNo: invoice.invoice_no,
    orderNo,
    issuedAt: String(invoice.issued_at),
    paidAt: String(invoice.issued_at),
    tenantName: snapshot.tenant_name || tenant.name || "Organization",
    billingEmail: toEmail,
    countryCode: snapshot.country_code ?? null,
    taxId: snapshot.tax_id ?? null,
    provider: snapshot.provider || "midtrans",
    currency,
    subtotalMinor,
    discountMinor,
    taxLabel: (invoice.tax_label as string | null) ?? null,
    taxMinor,
    gatewayFeeMinor,
    totalMinor,
  });

  const siteUrl = getSiteUrl();
  const billingUrl = `${siteUrl}/org/${encodeURIComponent(tenant.slug)}/billing`;
  const html = renderTopupReceiptEmail({
    tenantName: tenant.name || "Organization",
    invoiceNo: invoice.invoice_no,
    receiptNo,
    paidDateLabel: formatDate(new Date(String(invoice.issued_at)), { language: lang }),
    creditsQtyLabel: formatCreditUnits(subtotalMinor, currency, lang),
    unitPriceLabel: formatMoney(unitMinor, currency, lang),
    subtotalLabel: formatMoney(subtotalMinor, currency, lang),
    discountLabel: discountMinor > 0 ? `-${formatMoney(discountMinor, currency, lang)}` : null,
    taxLabel: taxMinor > 0 ? (invoice.tax_label as string | null) || "Tax" : "Tax (0%)",
    taxAmountLabel: formatMoney(taxMinor, currency, lang),
    gatewayFeeLabel: gatewayFeeMinor > 0 ? formatMoney(gatewayFeeMinor, currency, lang) : null,
    totalLabel: formatMoney(totalMinor, currency, lang),
    amountDueLabel: formatMoney(0, currency, lang),
    creditsAddedLabel: `+${formatCreditUnits(subtotalMinor, currency, lang)}`,
    balanceLabel: formatCreditUnits(input.balanceAfterMinor, currency, lang),
    providerLabel: provider,
    billingUrl,
    siteUrl,
  });

  const { default: nodemailer } = await import("nodemailer");
  const transporter = hasSmtp
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: /^true$/i.test(process.env.SMTP_SECURE || "false"),
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      })
    : await (async () => {
        const testAccount = await nodemailer.createTestAccount();
        return nodemailer.createTransport({
          host: "smtp.ethereal.email",
          port: 587,
          secure: false,
          auth: { user: testAccount.user, pass: testAccount.pass },
        });
      })();

  const from = process.env.EMAIL_FROM || "no-reply@example.com";
  await transporter.sendMail({
    from,
    to: toEmail,
    subject: stripCrlf(`Invoice ${invoice.invoice_no} - Certify Top-Up`),
    html,
    attachments: [
      {
        filename: `${invoice.invoice_no}.pdf`,
        content: Buffer.from(pdfBytes),
        contentType: "application/pdf",
      },
    ],
  });
}
