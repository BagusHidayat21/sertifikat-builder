/** What a row's client islands need about a certificate (serializable). */
export interface CertificateView {
  id: string;
  certificateNo: string;
  name: string;
  email: string | null;
  issueDate: string;
  expiredDate: string | null;
  category: string | null;
  templateName: string | null;
  /** Past its expiry date (WIB). */
  expired: boolean;
  emailSentAt: string | null;
  imageUrl: string | null;
  scoreImageUrl: string | null;
  pdfUrl: string | null;
  /** Absolute address of the public check page. */
  checkUrl: string;
}
