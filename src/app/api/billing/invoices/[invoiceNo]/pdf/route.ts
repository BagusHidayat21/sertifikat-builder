import { NextRequest, NextResponse } from "next/server";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { renderInvoicePdf } from "@/lib/billing/invoice-pdf";
import { deriveGatewayFeeMinor } from "@/lib/billing/topup";
import { normalizeCurrency } from "@/features/billing";

const INVOICE_NO_RE = /^INV-TOP-\d{8}-[A-F0-9]{8}$/i;

/**
 * GET /api/billing/invoices/[invoiceNo]/pdf
 *
 * TENANT (owner or manager): generates and streams the paid top-up invoice PDF.
 */
export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/billing/invoices/[invoiceNo]/pdf">,
) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const rawInvoiceNo = (await ctx.params).invoiceNo?.trim() ?? "";
  if (!INVOICE_NO_RE.test(rawInvoiceNo)) {
    return NextResponse.json({ error: "Invalid invoice number" }, { status: 400 });
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: invoice, error } = await admin
      .from("invoices")
      .select(
        "id, tenant_id, topup_order_id, invoice_no, billing_snapshot, currency, subtotal_minor, discount_minor, tax_label, tax_minor, total_minor, issued_at",
      )
      .eq("invoice_no", rawInvoiceNo.toUpperCase())
      .maybeSingle();

    if (error) {
      console.error("[billing/invoices/pdf] lookup failed:", error.message);
      return NextResponse.json({ error: "Failed to load invoice" }, { status: 500 });
    }
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const isPlatformBillingViewer =
      auth.ctx.platformRole === "admin_certivo" || auth.ctx.platformRole === "billing_certivo";
    if (!isPlatformBillingViewer) {
      const access = await checkTenantAccess(auth.ctx, invoice.tenant_id, ["owner", "manager"]);
      if (!access.ok) return access.response;
    }

    const snapshot = (invoice.billing_snapshot ?? {}) as {
      tenant_name?: string;
      billing_email?: string | null;
      country_code?: string | null;
      tax_id?: string | null;
      provider?: string;
    };
    const orderNo = invoice.invoice_no.replace(/^INV-/, "");

    const subtotalMinor = Number(invoice.subtotal_minor ?? 0);
    const discountMinor = Number(invoice.discount_minor ?? 0);
    const taxMinor = Number(invoice.tax_minor ?? 0);
    const totalMinor = Number(invoice.total_minor ?? 0);
    const gatewayFeeMinor = deriveGatewayFeeMinor(
      subtotalMinor,
      discountMinor,
      taxMinor,
      totalMinor,
    );

    const pdfBytes = await renderInvoicePdf({
      invoiceNo: invoice.invoice_no,
      orderNo,
      issuedAt: String(invoice.issued_at),
      paidAt: String(invoice.issued_at),
      tenantName: snapshot.tenant_name || "Organization",
      billingEmail: snapshot.billing_email ?? null,
      countryCode: snapshot.country_code ?? null,
      taxId: snapshot.tax_id ?? null,
      provider: snapshot.provider || "midtrans",
      currency: normalizeCurrency(String(invoice.currency)),
      subtotalMinor,
      discountMinor,
      taxLabel: (invoice.tax_label as string | null) ?? null,
      taxMinor,
      gatewayFeeMinor,
      totalMinor,
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${invoice.invoice_no}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[billing/invoices/pdf] error:", err);
    return NextResponse.json({ error: "Failed to generate invoice PDF" }, { status: 500 });
  }
}
