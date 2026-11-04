"use client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Trash2, Edit } from "lucide-react";
import type { Certificate } from "@/features/certificates";
import { CertificateViewer } from "./viewer/CertificateViewer";

interface CertificatePreviewDialogProps {
  previewCertificate: Certificate | null;
  setPreviewCertificate: (cert: Certificate | null) => void;
  frontSrc: string | null;
  backSrc: string | null;
  /** The template has a back side, so a missing back image is a problem worth showing. */
  backExpected: boolean;
  expiredOverlayUrl: string | null;
  isCertificateExpired: (cert: Certificate) => boolean;
  formatDateShort: (input?: string | null) => string;
  canDelete: boolean;
  deletingCertificateId: string | null;
  tenantRole: string | null;
  requestDelete: (id: string) => Promise<void>;
  openEdit: (cert: Certificate) => void;
  t: (key: string) => string;
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

export function CertificatePreviewDialog({
  previewCertificate,
  setPreviewCertificate,
  frontSrc,
  backSrc,
  backExpected,
  expiredOverlayUrl,
  isCertificateExpired,
  formatDateShort,
  canDelete,
  deletingCertificateId,
  tenantRole,
  requestDelete,
  openEdit,
  t,
}: CertificatePreviewDialogProps) {
  const expired = previewCertificate ? isCertificateExpired(previewCertificate) : false;

  return (
    <Dialog
      open={!!previewCertificate}
      onOpenChange={(open) => {
        if (!open) setPreviewCertificate(null);
      }}
    >
      <DialogContent className="flex max-h-[95vh] w-full max-w-6xl flex-col gap-3 overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="text-xl font-bold sm:text-2xl">
            {t("certificates.previewTitle")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {previewCertificate?.certificate_no}
          </DialogDescription>
        </DialogHeader>

        {previewCertificate && (
          <>
            <dl className="grid flex-shrink-0 grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-border bg-card p-3 md:grid-cols-5">
              <Detail label={t("certificates.certificateNo").replace(/:$/, "")}>
                <span className="font-mono">{previewCertificate.certificate_no}</span>
              </Detail>
              <Detail label={t("certificates.recipient")}>{previewCertificate.name}</Detail>
              <Detail label={t("certificates.category")}>
                {previewCertificate.category || "—"}
              </Detail>
              <Detail label={t("certificates.issuedDate")}>
                {formatDateShort(previewCertificate.issue_date)}
              </Detail>
              <Detail label={t("certificates.expiryDate")}>
                <span className={expired ? "text-destructive" : undefined}>
                  {formatDateShort(previewCertificate.expired_date)}
                  {expired && ` (${t("certificates.expired")})`}
                </span>
              </Detail>
              {previewCertificate.description && (
                <div className="col-span-2 min-w-0 md:col-span-5">
                  <dt className="text-xs font-medium text-muted-foreground">
                    {t("certificates.description")}
                  </dt>
                  <dd className="text-sm text-foreground">{previewCertificate.description}</dd>
                </div>
              )}
            </dl>

            <CertificateViewer
              key={previewCertificate.id}
              frontSrc={frontSrc}
              backSrc={backSrc}
              backExpected={backExpected}
              overlaySrc={expired ? expiredOverlayUrl : null}
              className="h-[58vh] min-h-[320px] flex-shrink-0"
            />

            <div className="flex flex-shrink-0 flex-col justify-between gap-3 border-t border-border pt-3 sm:flex-row sm:gap-4">
              <Button
                variant="destructive"
                onClick={() => {
                  const id = previewCertificate.id;
                  setPreviewCertificate(null);
                  void requestDelete(id);
                }}
                disabled={!canDelete || deletingCertificateId === previewCertificate.id}
              >
                {deletingCertificateId === previewCertificate.id ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-white" />
                    {t("certificates.deleting")}
                  </>
                ) : (
                  <>
                    <Trash2 aria-hidden="true" />
                    {t("certificates.deleteCertificate")}
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const cert = previewCertificate;
                  setPreviewCertificate(null);
                  openEdit(cert);
                }}
                disabled={tenantRole === "staff" || !tenantRole}
              >
                <Edit aria-hidden="true" />
                {t("certificates.editCertificate")}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
