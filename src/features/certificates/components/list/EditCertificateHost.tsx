"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";
import type { TranslationKey } from "@/contexts/language/config";
import { useEditCertificate } from "../../hooks/useEditCertificate";
import { updateCertificate } from "../../mutations";
import { getCertificate } from "../../queries";
import { EditCertificateDialog } from "../EditCertificateDialog";

interface EditCertificateHostProps {
  certificateId: string;
  /** Called once the dialog has closed (saved, cancelled or failed to load). */
  onClosed: () => void;
}

/**
 * Mounted only while a certificate is being edited: loads the full row, opens the existing edit
 * dialog (which re-renders the image when a printed field changes), then refreshes the list.
 * Who may edit is decided by RLS and `updateCertificate`, not by this component.
 */
export function EditCertificateHost({ certificateId, onClosed }: EditCertificateHostProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const translate = (key: string) => t(key as TranslationKey);
  const edit = useEditCertificate({
    update: async (id, data) => {
      const saved = await updateCertificate(id, data);
      router.refresh();
      return saved;
    },
    t: translate,
  });

  const { openEdit, isOpen } = edit;
  const opened = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getCertificate(certificateId)
      .then((certificate) => {
        if (cancelled) return;
        if (!certificate) {
          toast.error(t("app.error.load"));
          onClosed();
          return;
        }
        opened.current = true;
        openEdit(certificate);
      })
      .catch(() => {
        if (cancelled) return;
        toast.error(t("app.error.load"));
        onClosed();
      });
    return () => {
      cancelled = true;
    };
    // Load once per certificate; `t` and `onClosed` do not change what is loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certificateId, openEdit]);

  useEffect(() => {
    if (opened.current && !isOpen) onClosed();
  }, [isOpen, onClosed]);

  return <EditCertificateDialog edit={edit} t={translate} />;
}
