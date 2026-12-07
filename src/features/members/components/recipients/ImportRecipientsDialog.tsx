"use client";

import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { importRecipients } from "../../actions";
import { IMPORT_LIMIT, IMPORT_TEMPLATE_HEADERS, type ImportPlan, planImport } from "../../service";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Recipients from an Excel/CSV file: read in the browser, checked, then sent in one action. */
export function ImportRecipientsDialog({
  slug,
  open,
  onOpenChange,
}: {
  slug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("app.recipients.import.title")}
      description={t("app.recipients.import.lead")}
    >
      <ImportForm slug={slug} onDone={() => onOpenChange(false)} />
    </AppDialog>
  );
}

function ImportForm({ slug, onDone }: { slug: string; onDone: () => void }) {
  const { t } = useLanguage();
  const [fileName, setFileName] = useState<string | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [problem, setProblem] = useState<"read" | "empty" | "tooMany" | "tooBig" | null>(null);
  const [reading, setReading] = useState(false);
  const [sending, setSending] = useState(false);

  async function readFile(file: File) {
    setPlan(null);
    setProblem(null);
    setFileName(file.name);
    if (file.size > MAX_FILE_BYTES) return setProblem("tooBig");
    setReading(true);
    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = sheet
        ? XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" })
        : [];
      if (rows.length === 0) setProblem("empty");
      else if (rows.length > IMPORT_LIMIT) setProblem("tooMany");
      else setPlan(planImport(rows));
    } catch {
      setProblem("read");
    } finally {
      setReading(false);
    }
  }

  async function downloadTemplate() {
    const XLSX = await import("xlsx");
    const sheet = XLSX.utils.aoa_to_sheet([[...IMPORT_TEMPLATE_HEADERS]]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Penerima");
    XLSX.writeFile(book, "template-penerima.xlsx");
  }

  async function send() {
    if (!plan || plan.valid.length === 0) return;
    setSending(true);
    const result = await importRecipients(slug, plan.valid);
    setSending(false);
    if (!result.ok && result.added === 0) {
      toast.error(t("app.recipients.import.failed"));
      return;
    }
    toast.success(
      t("app.recipients.import.done", { added: result.added, skipped: result.skipped }),
    );
    onDone();
  }

  return (
    <>
      <div className={`${dialogBody} space-y-4`}>
        <div className="flex flex-col gap-3 rounded-xl bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-soft">{t("app.recipients.import.columns")}</p>
          <button
            type="button"
            onClick={() => void downloadTemplate()}
            className={buttonStyles({ variant: "secondary", size: "sm", className: "shrink-0" })}
          >
            <Download aria-hidden="true" />
            {t("app.recipients.import.template")}
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-line px-6 py-8 text-center transition-colors hover:border-brand hover:bg-brand/5 focus-within:border-brand">
          <FileSpreadsheet className="size-7 text-brand-strong" aria-hidden="true" />
          <span className="mt-2 font-semibold text-ink">
            {fileName ?? t("app.recipients.import.pick")}
          </span>
          <span className="mt-1 text-sm text-ink-soft">{t("app.recipients.import.formats")}</span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void readFile(file);
              event.target.value = "";
            }}
          />
        </label>

        {reading && (
          <p className="flex items-center gap-2 text-sm text-ink-soft" role="status">
            <Loader2
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            {t("app.recipients.import.reading")}
          </p>
        )}
        {problem && (
          <FormAlert tone="error">
            {t(`app.recipients.import.problem.${problem}`, { limit: IMPORT_LIMIT })}
          </FormAlert>
        )}
        {plan && (
          <div role="status" className="rounded-xl border border-line px-4 py-3 text-sm">
            <p className="font-semibold text-ink">
              {t("app.recipients.import.ready", { count: plan.valid.length })}
            </p>
            {plan.invalidRows.length > 0 && (
              <p className="mt-1 text-ink-soft">
                {t("app.recipients.import.invalid", {
                  count: plan.invalidRows.length,
                  rows:
                    plan.invalidRows.slice(0, 10).join(", ") +
                    (plan.invalidRows.length > 10 ? "…" : ""),
                })}
              </p>
            )}
          </div>
        )}
      </div>
      <div className={dialogFooter}>
        <button
          type="button"
          onClick={onDone}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {t("common.cancel")}
        </button>
        <button
          type="button"
          onClick={() => void send()}
          disabled={!plan || plan.valid.length === 0 || sending}
          aria-busy={sending}
          className={buttonStyles({ size: "sm" })}
        >
          {sending ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Upload aria-hidden="true" />
          )}
          {t("app.recipients.import.submit")}
        </button>
      </div>
    </>
  );
}

/** "Import Excel" in the page header, with its dialog. */
export function ImportRecipientsButton({ slug }: { slug: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonStyles({ variant: "secondary", size: "sm" })}
      >
        <FileSpreadsheet aria-hidden="true" />
        {t("app.recipients.import.open")}
      </button>
      <ImportRecipientsDialog slug={slug} open={open} onOpenChange={setOpen} />
    </>
  );
}
