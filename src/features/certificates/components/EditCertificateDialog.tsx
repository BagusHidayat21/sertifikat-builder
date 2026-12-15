"use client";
import type { ReactNode } from "react";
import { AlertTriangle, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingButton } from "@/components/ui/loading-button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { EditCertificateState, EditField } from "../hooks/useEditCertificate";
import { CertificateViewer } from "./viewer/CertificateViewer";

interface EditCertificateDialogProps {
  edit: EditCertificateState;
  t: (key: string) => string;
}

function Notice({ tone, children }: { tone: "info" | "warning"; children: ReactNode }) {
  const Icon = tone === "warning" ? AlertTriangle : Info;
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-lg border p-3 text-sm",
        tone === "warning"
          ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
          : "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-200",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export function EditCertificateDialog({ edit, t }: EditCertificateDialogProps) {
  const { draft, editing, errors, touched, context, preview, saving } = edit;

  const field = (name: EditField, label: string, type: "text" | "date" = "text") => {
    const error = touched[name] ? errors[name] : undefined;
    const id = `edit-certificate-${name}`;
    return (
      <div className="space-y-1">
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          type={type}
          value={draft?.[name] ?? ""}
          onChange={(e) => edit.setField(name, e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          disabled={saving}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
            {t(error)}
          </p>
        )}
      </div>
    );
  };

  const blockerKey =
    context?.blocker === "no-render-data"
      ? "certificates.edit.noRenderData"
      : context?.blocker === "no-template"
        ? "certificates.edit.noTemplate"
        : context?.blocker === "no-layout"
          ? "certificates.edit.noLayout"
          : null;

  return (
    <Dialog
      open={edit.isOpen}
      onOpenChange={(open) => {
        if (!open) void edit.requestClose();
      }}
    >
      <DialogContent className="max-h-[95dvh] w-[calc(100vw-1.5rem)] max-w-6xl overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:p-6">
        <DialogHeader>
          <DialogTitle>{t("certificates.editCertificate")}</DialogTitle>
          <DialogDescription className="sr-only">{editing?.certificate_no}</DialogDescription>
        </DialogHeader>

        {draft && editing && (
          <form
            className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]"
            onSubmit={(e) => {
              e.preventDefault();
              void edit.submit();
            }}
            noValidate
          >
            <div className="min-w-0 space-y-3">
              {context === null && (
                <div
                  role="status"
                  aria-label={t("certificates.edit.checking")}
                  className="space-y-2"
                >
                  <Skeleton className="h-12 w-full" />
                  <p className="sr-only">{t("certificates.edit.checking")}</p>
                </div>
              )}
              {blockerKey && <Notice tone="warning">{t(blockerKey)}</Notice>}
              {context && !context.blocker && (
                <Notice tone="info">{t("certificates.edit.willRerender")}</Notice>
              )}
              {context?.layoutChanged && (
                <Notice tone="warning">{t("certificates.edit.layoutChanged")}</Notice>
              )}
              {preview.overflowLayerIds.length > 0 && (
                <Notice tone="warning">
                  {t("certificates.edit.overflow").replace(
                    "{layers}",
                    preview.overflowLayerIds.join(", "),
                  )}
                </Notice>
              )}

              {field("certificate_no", t("certificates.certificateNo").replace(/:$/, ""))}
              {field("name", t("certificates.recipientName"))}
              {field("description", t("certificates.description"))}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {field("issue_date", t("certificates.issueDate").replace(/:$/, ""), "date")}
                {field("expired_date", t("certificates.expiredDate"), "date")}
              </div>
              {field("category", t("certificates.category"))}
              {edit.customFields.length > 0 && (
                <details className="rounded-lg border border-border bg-muted/20">
                  <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-foreground">
                    {t("certificates.edit.customSection").replace(
                      "{count}",
                      String(edit.customFields.length),
                    )}
                  </summary>
                  <div className="max-h-72 space-y-2.5 overflow-y-auto border-t border-border p-3">
                    {edit.customFields.map((item) => (
                      <div key={item.id} className="space-y-1">
                        <Label htmlFor={`edit-custom-${item.id}`} className="text-xs">
                          {item.label}
                        </Label>
                        <Input
                          id={`edit-custom-${item.id}`}
                          type="text"
                          value={edit.customDraft[item.id] ?? ""}
                          onChange={(e) => edit.setCustomField(item.id, e.target.value)}
                          disabled={saving}
                        />
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>

            <div className="relative min-w-0 space-y-2">
              <CertificateViewer
                key={editing.id}
                frontSrc={edit.frontSrc}
                backSrc={edit.backSrc}
                backExpected={edit.backExpected}
                className="h-[48vh] min-h-[280px]"
              />
              <div
                className="flex min-h-5 items-center gap-2 text-xs text-muted-foreground"
                aria-live="polite"
              >
                {preview.rendering ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    {t("certificates.edit.previewRendering")}
                  </>
                ) : preview.failed ? (
                  <span className="text-destructive">{t("certificates.edit.previewError")}</span>
                ) : edit.willRerender ? (
                  t("certificates.edit.previewHint")
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 lg:col-span-2">
              <span className="text-xs text-muted-foreground">
                {!edit.hasChanges && t("certificates.edit.noChanges")}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void edit.requestClose()}
                  disabled={saving}
                >
                  {t("common.cancel")}
                </Button>
                <LoadingButton
                  type="submit"
                  variant="primary"
                  isLoading={saving}
                  loadingText={
                    edit.willRerender ? t("certificates.edit.saveRerendering") : t("common.saving")
                  }
                  disabled={!edit.hasChanges}
                  className="px-4 py-2 text-sm"
                >
                  {t("common.save")}
                </LoadingButton>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
