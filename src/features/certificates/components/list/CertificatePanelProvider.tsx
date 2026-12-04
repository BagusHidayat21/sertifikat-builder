"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { useLanguage } from "@/contexts/language";
import { deleteCertificate } from "../../actions";
import { CertificatePreviewSheet } from "./CertificatePreviewSheet";
import { EditCertificateHost } from "./EditCertificateHost";
import { PrintOverlayDialog, type PrintRequest } from "./PrintOverlayDialog";
import { SendCertificateDialog } from "./SendCertificateDialog";
import type { CertificateView } from "./types";

type Panel = "preview" | "send" | "edit" | "delete";

interface CertificatePanelApi {
  open: (panel: Panel, certificate: CertificateView) => void;
  copyLink: (certificate: CertificateView) => Promise<void>;
  /** The print version for pre-printed paper of one certificate or a whole issue run. */
  openPrint: (request: PrintRequest) => void;
  /** Owners and managers: edit, delete and the print version. */
  canManage: boolean;
}

const CertificatePanelContext = createContext<CertificatePanelApi | null>(null);

/**
 * The panels of the certificate list (preview, send, edit, delete, print). Rows only ask to open
 * one.
 */
export function useCertificatePanel(): CertificatePanelApi {
  const api = useContext(CertificatePanelContext);
  if (!api) throw new Error("useCertificatePanel needs a CertificatePanelProvider");
  return api;
}

interface CertificatePanelProviderProps {
  slug: string;
  canManage: boolean;
  children: ReactNode;
}

/**
 * Holds which certificate is open in which panel, so the list renders one set of dialogs instead
 * of one per row. The preview sheet can hand over to send/edit/delete without closing the list.
 */
export function CertificatePanelProvider({
  slug,
  canManage,
  children,
}: CertificatePanelProviderProps) {
  const { t } = useLanguage();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [certificate, setCertificate] = useState<CertificateView | null>(null);
  const [printRequest, setPrintRequest] = useState<PrintRequest | null>(null);

  const open = useCallback((next: Panel, target: CertificateView) => {
    setCertificate(target);
    setPanel(next);
  }, []);
  const close = useCallback(() => setPanel(null), []);

  const copyLink = useCallback(
    async (target: CertificateView) => {
      try {
        await navigator.clipboard.writeText(target.checkUrl);
        toast.success(t("app.certs.linkCopied"));
      } catch {
        toast.error(t("app.team.copyFailed"));
      }
    },
    [t],
  );

  const openPrint = useCallback(
    (request: PrintRequest) => {
      if (canManage) setPrintRequest(request);
    },
    [canManage],
  );

  const api = useMemo(
    () => ({ open, copyLink, openPrint, canManage }),
    [open, copyLink, openPrint, canManage],
  );

  return (
    <CertificatePanelContext.Provider value={api}>
      {children}
      {canManage && (
        <PrintOverlayDialog
          request={printRequest}
          onOpenChange={(next) => !next && setPrintRequest(null)}
        />
      )}
      {certificate && (
        <>
          <CertificatePreviewSheet
            open={panel === "preview"}
            onOpenChange={(next) => !next && close()}
            certificate={certificate}
          />
          <SendCertificateDialog
            open={panel === "send"}
            onOpenChange={(next) => !next && close()}
            certificate={certificate}
          />
          {panel === "edit" && canManage && (
            <EditCertificateHost certificateId={certificate.id} onClosed={close} />
          )}
          {canManage && (
            <ConfirmDialog
              open={panel === "delete"}
              onOpenChange={(next) => !next && close()}
              title={t("app.certs.deleteTitle")}
              body={t("app.certs.deleteBody", { number: certificate.certificateNo })}
              confirmLabel={t("common.delete")}
              onConfirm={async () => {
                const { ok } = await deleteCertificate(slug, certificate.id);
                if (ok) toast.success(t("app.certs.deleted"));
                else toast.error(t("app.error.delete"));
                return ok;
              }}
            />
          )}
        </>
      )}
    </CertificatePanelContext.Provider>
  );
}
