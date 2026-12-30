"use client";

import { BatchRenameDialog } from "./BatchRenameDialog";
import { BulkDeleteCertificatesDialog } from "./BulkDeleteCertificatesDialog";
import { BulkRenewRetentionDialog } from "./BulkRenewRetentionDialog";
import { BulkRerenderDialog } from "./BulkRerenderDialog";
import { BulkSendEmailDialog } from "./BulkSendEmailDialog";

interface CertificateSelectionDialogsProps {
  organizationSlug: string;
  selectedIds: string[];
  batchFilter: string;
  renameOpen: boolean;
  setRenameOpen: (open: boolean) => void;
  deleteOpen: boolean;
  setDeleteOpen: (open: boolean) => void;
  emailOpen: boolean;
  setEmailOpen: (open: boolean) => void;
  rerenderOpen: boolean;
  setRerenderOpen: (open: boolean) => void;
  renewOpen: boolean;
  setRenewOpen: (open: boolean) => void;
  onClearSelection: () => void;
  onSelectIds: (ids: string[], checked: boolean) => void;
}

export function CertificateSelectionDialogs({
  organizationSlug,
  selectedIds,
  batchFilter,
  renameOpen,
  setRenameOpen,
  deleteOpen,
  setDeleteOpen,
  emailOpen,
  setEmailOpen,
  rerenderOpen,
  setRerenderOpen,
  renewOpen,
  setRenewOpen,
  onClearSelection,
  onSelectIds,
}: CertificateSelectionDialogsProps) {
  if (selectedIds.length === 0) return null;

  const idsKey = selectedIds.join(",");

  return (
    <>
      {renameOpen && (
        <BatchRenameDialog
          key={`sel-${selectedIds.length}-${batchFilter}`}
          open={renameOpen}
          onOpenChange={setRenameOpen}
          organizationSlug={organizationSlug}
          certificateIds={selectedIds}
          initialName={batchFilter && batchFilter !== "__none__" ? batchFilter : ""}
          onSuccess={onClearSelection}
        />
      )}
      {deleteOpen && (
        <BulkDeleteCertificatesDialog
          key={`del-${idsKey}`}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          certificateIds={selectedIds}
          organizationSlug={organizationSlug}
          onAllDeleted={onClearSelection}
          onPartialDeleted={(failedIds) => {
            onClearSelection();
            onSelectIds(failedIds, true);
          }}
        />
      )}
      {rerenderOpen && (
        <BulkRerenderDialog
          key={`rerender-${idsKey}`}
          open={rerenderOpen}
          onOpenChange={setRerenderOpen}
          certificateIds={selectedIds}
          onCompleted={onClearSelection}
        />
      )}
      {emailOpen && (
        <BulkSendEmailDialog
          key={`mail-${idsKey}`}
          open={emailOpen}
          onOpenChange={setEmailOpen}
          organizationSlug={organizationSlug}
          certificateIds={selectedIds}
          onCompleted={onClearSelection}
        />
      )}
      {renewOpen && (
        <BulkRenewRetentionDialog
          key={`renew-${idsKey}`}
          open={renewOpen}
          onOpenChange={setRenewOpen}
          organizationSlug={organizationSlug}
          certificateIds={selectedIds}
          onCompleted={onClearSelection}
        />
      )}
    </>
  );
}
