"use client";

import { useCallback, useEffect, useRef } from "react";
import { useSearchCore } from "./useSearchCore";
import { useCertificateExport } from "@/features/certificates/hooks/useCertificateExport";
import { useCertificateEmail } from "@/features/certificates/hooks/useCertificateEmail";

export function useSearchPage() {
  const core = useSearchCore();
  const exportOps = useCertificateExport({ t: core.t });
  const emailOps = useCertificateEmail({ t: core.t });

  // In the original useSearchPage, closing the send email dialog also automatically
  // closed the underlying preview dialog to return directly to the search list.
  const handleCloseSendModal = useCallback(() => {
    emailOps.closeSendModal();
    core.setPreviewOpen(false);
    core.setPreviewCert(null);
    core.setIsModalOpen(false);
  }, [emailOps, core]);

  // If emailOps closes the send modal by itself (e.g. after a successful send), close the preview
  // too. Only react to the open -> closed transition: the modal is closed whenever the preview is
  // merely opened, and closing the preview then would make search results impossible to open.
  const wasSendModalOpen = useRef(false);
  const { sendModalOpen } = emailOps;
  const { setPreviewOpen, setPreviewCert, setIsModalOpen } = core;
  useEffect(() => {
    if (wasSendModalOpen.current && !sendModalOpen) {
      setPreviewOpen(false);
      setPreviewCert(null);
      setIsModalOpen(false);
    }
    wasSendModalOpen.current = sendModalOpen;
  }, [sendModalOpen, setPreviewOpen, setPreviewCert, setIsModalOpen]);

  // Wrap the confirmSendEmail so that it also triggers the dialog close cleanup consistently
  const handleConfirmSendEmail = useCallback(async () => {
    await emailOps.confirmSendEmail();
    if (!emailOps.sendModalOpen) {
      core.setPreviewOpen(false);
      core.setPreviewCert(null);
      core.setIsModalOpen(false);
    }
  }, [emailOps, core]);

  return {
    ...core,
    ...exportOps,
    ...emailOps,
    closeSendModal: handleCloseSendModal,
    confirmSendEmail: handleConfirmSendEmail,
    // Provide explicit setter for form errors in case old components need it,
    // although we refactored SendEmailDialog to not need it.
    setSendFormErrors: () => {},
  };
}
