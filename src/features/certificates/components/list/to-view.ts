import { checkPath, imageSrc, isCertificateExpired } from "@/features/verification";
import type { CertificateRow } from "../../server";
import type { CertificateView } from "./types";

/** A listed certificate as its preview panel and actions need it; origin = the site's address. */
export function toCertificateView(row: CertificateRow, origin: string): CertificateView {
  return {
    id: row.id,
    certificateNo: row.certificateNo,
    name: row.name,
    email: row.email,
    issueDate: row.issueDate,
    expiredDate: row.expiredDate,
    category: row.category,
    templateName: row.templateName,
    expired: isCertificateExpired(row.expiredDate),
    emailSentAt: row.emailSentAt,
    imageUrl: imageSrc(row.imageUrl, row.updatedAt),
    scoreImageUrl: imageSrc(row.scoreImageUrl, row.updatedAt),
    pdfUrl: imageSrc(row.pdfUrl, row.updatedAt),
    checkUrl: `${origin}${checkPath(row.checkNumber || row.certificateNo)}`,
  };
}
