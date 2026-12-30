import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkPath } from "@/features/verification/service";
import { auditRequestMeta, writeAuditLog } from "@/lib/audit/server";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { renderCertificateEmail } from "@/lib/email/templates";
import { formatDate } from "@/lib/i18n/format";
import { stripCrlf } from "@/lib/security/html";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getSiteUrl } from "@/lib/utils/site-url";

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

const bodySchema = z.object({
  certificateId: z.uuid(),
  recipientEmail: z.email().max(254),
  recipientName: z.string().max(200).nullish(),
  imageUrl: z
    .string()
    .min(1)
    .max(MAX_IMAGE_BYTES * 2),
  scoreImageUrl: z
    .string()
    .max(MAX_IMAGE_BYTES * 2)
    .nullish(),
  certificateNo: z.string().max(100).nullish(),
  subject: z.string().max(200).nullish(),
  message: z.string().max(5000).nullish(),
  issueDate: z.string().max(50).nullish(),
  expiryDate: z.string().max(50).nullish(),
  certificateType: z.string().max(100).nullish(),
});

function allowedOrigins(): Set<string> {
  const origins = new Set<string>();
  for (const raw of [process.env.NEXT_PUBLIC_APP_URL, process.env.NEXT_PUBLIC_SUPABASE_URL]) {
    try {
      if (raw) origins.add(new URL(raw).origin);
    } catch {
      /* ignore malformed env value */
    }
  }
  return origins;
}

/**
 * Resolve a client-supplied image reference to a URL the server may fetch.
 * Only the app's own origin and the Supabase origin are allowed (SSRF guard).
 * Relative paths are resolved against NEXT_PUBLIC_APP_URL, never the Origin header.
 */
function resolveImageUrl(input: string): string | null {
  if (input.startsWith("/") && !input.startsWith("//")) {
    const base = process.env.NEXT_PUBLIC_APP_URL;
    if (!base) return null;
    try {
      return new URL(input, base).toString();
    } catch {
      return null;
    }
  }
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (allowedOrigins().has(parsed.origin)) return parsed.toString();
  if (
    process.env.NODE_ENV !== "production" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  ) {
    return parsed.toString();
  }
  return null;
}

type ImageFile = { buffer: Buffer; mime: string; filename: string };

function extForMime(mime: string): string {
  if (mime.includes("png")) return "png";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  if (mime.includes("webp")) return "webp";
  return "bin";
}

async function loadImage(input: string): Promise<ImageFile> {
  const dataMatch = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/i.exec(input);
  if (dataMatch) {
    const buffer = Buffer.from(dataMatch[2], "base64");
    if (buffer.length > MAX_IMAGE_BYTES) throw new Error("Image too large");
    const mime = dataMatch[1].toLowerCase();
    return { buffer, mime, filename: `certificate.${extForMime(mime)}` };
  }

  const url = resolveImageUrl(input);
  if (!url) throw new Error("Image URL not allowed");

  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Failed to fetch image: ${res.status}`);

  const mime = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!mime.startsWith("image/")) throw new Error("URL did not return an image");
  if (Number(res.headers.get("content-length") || 0) > MAX_IMAGE_BYTES) {
    throw new Error("Image too large");
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error("Image too large");

  return { buffer, mime, filename: `certificate.${extForMime(mime)}` };
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const json = await req.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const body = parsed.data;
    if (/[,;<>\r\n]/.test(body.recipientEmail)) {
      return NextResponse.json({ error: "Invalid recipient email" }, { status: 400 });
    }

    // Always authorize against the certificate's owning organization (blocks SMTP relay).
    const admin = getSupabaseAdmin();
    const { data: certRow, error: certErr } = await admin
      .from("certificates")
      .select("tenant_id, certificate_no, check_number")
      .eq("id", body.certificateId)
      .maybeSingle();
    if (certErr) {
      console.error("/api/send-certificate cert lookup failed", certErr.message);
      return NextResponse.json({ error: "Failed to verify certificate" }, { status: 500 });
    }
    if (!certRow) {
      return NextResponse.json({ error: "Certificate not found" }, { status: 404 });
    }
    const access = await checkTenantAccess(auth.ctx, certRow.tenant_id);
    if (!access.ok) return access.response;
    const verifiedTenantId = certRow.tenant_id;

    const rl = checkRateLimit(`send-cert:${verifiedTenantId}`, 60, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many email requests. Please retry shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
      );
    }

    let mainFile: ImageFile;
    let scoreFile: ImageFile | null = null;
    try {
      mainFile = await loadImage(body.imageUrl);
      scoreFile = body.scoreImageUrl ? await loadImage(body.scoreImageUrl) : null;
    } catch (err) {
      console.error("/api/send-certificate image error", err);
      return NextResponse.json({ error: "Invalid image" }, { status: 400 });
    }

    // Dynamically import nodemailer on the server
    const { default: nodemailer } = await import("nodemailer");

    // Configure transporter based on env
    let transporter;

    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: /^true$/i.test(process.env.SMTP_SECURE || "false"),
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else if (/^true$/i.test(process.env.ETHEREAL || "")) {
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
    } else {
      console.error("/api/send-certificate: email transport is not configured");
      return NextResponse.json({ error: "Email transport is not configured" }, { status: 500 });
    }

    // Sender is fixed by the server; never taken from the request.
    const from = process.env.EMAIL_FROM || "no-reply@example.com";

    const computedSubject =
      body.subject && body.subject.trim().length > 0
        ? stripCrlf(body.subject).slice(0, 200)
        : stripCrlf(
            `E-Certificate ${body.certificateNo ? `#${body.certificateNo}` : ""} - Notification`,
          );

    const siteUrl = getSiteUrl();
    const verifyCode = certRow.check_number || certRow.certificate_no || body.certificateNo;
    const verifyUrl = verifyCode ? `${siteUrl}${checkPath(verifyCode)}` : undefined;

    const info = await transporter.sendMail({
      from,
      to: body.recipientEmail,
      subject: computedSubject,
      html: renderCertificateEmail({
        recipientEmail: body.recipientEmail,
        recipientName: body.recipientName ?? undefined,
        certificateNo: body.certificateNo ?? undefined,
        certificateType: body.certificateType ?? undefined,
        issueDate: body.issueDate ?? formatDate(new Date(), { language: "id" }),
        expiryDate: body.expiryDate ?? undefined,
        customMessage: body.message ?? undefined,
        verifyUrl,
        siteUrl,
        hasScoreAttachment: Boolean(scoreFile),
      }),
      attachments: [
        {
          filename: mainFile.filename,
          content: mainFile.buffer,
          contentType: mainFile.mime,
        },
        ...(scoreFile
          ? [
              {
                filename: scoreFile.filename.replace("certificate.", "score."),
                content: scoreFile.buffer,
                contentType: scoreFile.mime,
              },
            ]
          : []),
      ],
    });

    // If using Ethereal, provide preview URL for dev
    const previewUrl = nodemailer.getTestMessageUrl?.(info) || undefined;

    try {
      await admin
        .from("certificates")
        .update({ email_sent_at: new Date().toISOString() })
        .eq("id", body.certificateId)
        .eq("tenant_id", verifiedTenantId);
      const reqMeta = auditRequestMeta(req);
      await writeAuditLog(admin, {
        tenantId: verifiedTenantId,
        actorUserId: auth.ctx.user.id,
        actorRole: access.ctx.role,
        action: "certificate.emailed",
        resourceType: "certificate",
        resourceId: body.certificateId,
        ipAddress: reqMeta.ipAddress,
        userAgent: reqMeta.userAgent,
      });
    } catch (trackErr) {
      console.error("/api/send-certificate post-send tracking failed", trackErr);
    }

    return NextResponse.json({ ok: true, messageId: info.messageId, previewUrl });
  } catch (err: unknown) {
    console.error("/api/send-certificate error", err);
    return NextResponse.json({ error: "Failed to send" }, { status: 500 });
  }
}
