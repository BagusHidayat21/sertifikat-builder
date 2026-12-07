"use client";

import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { useLanguage } from "@/contexts/language";
import { authFetch } from "@/lib/api/auth-fetch";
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
  /** Certificates ticked in the list (owners and managers), for one print PDF. */
  selected: ReadonlySet<string>;
  toggle: (id: string) => void;
  /** Ticks (or unticks) all of `ids` at once. */
  select: (ids: readonly string[], on: boolean) => void;
  clearSelection: () => void;
}

const CertificatePanelContext = createContext<CertificatePanelApi | null>(null);

/**
 * The panels of the certificate list (preview, send, edit, delete, print) and the rows ticked for
 * printing. Rows only ask to open one.
 */
export function useCertificatePanel(): CertificatePanelApi {
  const api = useContext(CertificatePanelContext);
  if (!api) throw new Error("useCertificatePanel needs a CertificatePanelProvider");
  return api;
}

interface CertificatePanelProviderProps {
  canManage: boolean;
  children: ReactNode;
}

/**
 * Holds which certificate is open in which panel, so the list renders one set of dialogs instead
 * of one per row. The preview sheet can hand over to send/edit/delete without closing the list.
 */
export function CertificatePanelProvider({ canManage, children }: CertificatePanelProviderProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [certificate, setCertificate] = useState<CertificateView | null>(null);
  const [printRequest, setPrintRequest] = useState<PrintRequest | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());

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
  const toggle = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const select = useCallback((ids: readonly string[], on: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);
  const clearSelection = useCallback(() => setSelected(new Set()), []);

  const api = useMemo(
    () => ({ open, copyLink, openPrint, canManage, selected, toggle, select, clearSelection }),
    [open, copyLink, openPrint, canManage, selected, toggle, select, clearSelection],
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
                // The route removes Storage files first, then the DB row (the bucket is server-only).
                const response = await authFetch(`/api/certificates/${certificate.id}`, {
                  method: "DELETE",
                }).catch(() => null);
                const payload = (await response?.json().catch(() => null)) as {
                  ok?: boolean;
                  status?: string;
                } | null;
                const ok = Boolean(response?.ok && payload?.ok);
                if (ok) {
                  toast.success(t("app.certs.deleted"));
                  router.refresh();
                } else if (payload?.status === "storage_failed") {
                  toast.error(t("app.certs.deleteStorageFailed"));
                } else if (payload?.status === "partial") {
                  toast.error(t("app.certs.deletePartial"));
                  router.refresh();
                } else {
                  toast.error(t("app.error.delete"));
                }
                return ok;
              }}
            />
          )}
        </>
      )}
    </CertificatePanelContext.Provider>
  );
}
