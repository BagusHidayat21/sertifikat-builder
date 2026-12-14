"use client";

import { ImagePlus, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { supabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { generateXIDFilename } from "@/lib/utils/generate-xid";
import { createTemplate, updateTemplateDetails } from "../../actions";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const IMAGE_MAX_BYTES = 15 * 1024 * 1024;

export interface TemplateDetails {
  id: string;
  name: string;
  category: string;
  orientation: "landscape" | "portrait";
}

interface TemplateDetailsDialogProps {
  slug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The template to edit; absent to create one (with its pictures). */
  template?: TemplateDetails;
  /** Where to go after creating: the editor of the new template. */
  editorHref?: (id: string) => Route;
}

/** Create a template (name, category, orientation, pictures) or edit its details. */
export function TemplateDetailsDialog(props: TemplateDetailsDialogProps) {
  const { t } = useLanguage();
  return (
    <AppDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t(props.template ? "app.templates.editTitle" : "app.templates.newTitle")}
      description={t(props.template ? "app.templates.editLead" : "app.templates.newLead")}
      size={props.template ? "md" : "lg"}
    >
      <DetailsForm {...props} onDone={() => props.onOpenChange(false)} />
    </AppDialog>
  );
}

function PictureInput({
  label,
  hint,
  file,
  onFile,
}: {
  label: string;
  hint: string;
  file: File | null;
  onFile: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  return (
    <label className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-dashed border-line transition-colors hover:border-brand focus-within:border-brand">
      <span className="relative grid aspect-[4/3] place-items-center bg-surface">
        {preview ? (
          // A local object URL of the chosen file; next/image cannot optimise it.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="absolute inset-0 size-full object-contain p-2" />
        ) : (
          <ImagePlus
            className="size-7 text-ink-soft group-hover:text-brand-strong"
            aria-hidden="true"
          />
        )}
      </span>
      <span className="border-t border-line px-3 py-2">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="block truncate text-xs text-ink-soft">{file?.name ?? hint}</span>
      </span>
      <input
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="sr-only"
        onChange={(event) => {
          const next = event.target.files?.[0] ?? null;
          if (preview) URL.revokeObjectURL(preview);
          setPreview(next ? URL.createObjectURL(next) : null);
          onFile(next);
        }}
      />
    </label>
  );
}

async function upload(file: File): Promise<string> {
  const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const name = generateXIDFilename("tpl", extension);
  const { error } = await supabaseClient.storage
    .from("templates")
    .upload(name, file, { cacheControl: "3600", upsert: false, contentType: file.type });
  if (error) throw new Error(error.message);
  return name;
}

function DetailsForm({
  slug,
  template,
  editorHref,
  onDone,
}: TemplateDetailsDialogProps & { onDone: () => void }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [orientation, setOrientation] = useState<"landscape" | "portrait">(
    template?.orientation ?? "landscape",
  );
  const [dual, setDual] = useState(false);
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [problem, setProblem] = useState<
    "name" | "category" | "front" | "back" | "file" | "failed" | null
  >(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const category = String(form.get("category") ?? "").trim();
    if (!name) return setProblem("name");
    if (!category) return setProblem("category");
    const details = { name, category, orientation };

    if (template) {
      setBusy(true);
      const { ok } = await updateTemplateDetails(slug, template.id, details);
      setBusy(false);
      if (!ok) return setProblem("failed");
      toast.success(t("app.templates.saved"));
      return onDone();
    }

    if (!front) return setProblem("front");
    if (dual && !back) return setProblem("back");
    for (const file of [front, back]) {
      if (file && (!IMAGE_TYPES.includes(file.type) || file.size > IMAGE_MAX_BYTES)) {
        return setProblem("file");
      }
    }
    setProblem(null);
    setBusy(true);
    const uploadedNames: string[] = [];
    try {
      const frontName = await upload(front);
      uploadedNames.push(frontName);
      const backName = dual && back ? await upload(back) : null;
      if (backName) uploadedNames.push(backName);
      const result = await createTemplate(slug, { ...details, front: frontName, back: backName });
      if (!result.ok || !result.id) throw new Error("create");
      toast.success(t("app.templates.created"));
      onDone();
      if (editorHref) router.push(editorHref(result.id));
    } catch {
      if (uploadedNames.length > 0) {
        supabaseClient.storage
          .from("templates")
          .remove(uploadedNames)
          .catch((err) => console.error("[templates] failed create cleanup error:", err));
      }
      setProblem("failed");
    } finally {
      setBusy(false);
    }
  }

  const choice = (active: boolean) =>
    cn(
      "flex-1 rounded-[10px] border px-3 py-2 text-sm font-semibold transition-colors",
      active ? "border-brand bg-brand/10 text-ink" : "border-line text-ink-soft hover:bg-surface",
    );

  return (
    <form onSubmit={submit} noValidate>
      <div className={`${dialogBody} space-y-5`}>
        {problem === "failed" && <FormAlert tone="error">{t("app.error.save")}</FormAlert>}
        {problem === "file" && <FormAlert tone="error">{t("app.templates.fileError")}</FormAlert>}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field
            label={t("app.templates.name")}
            name="name"
            defaultValue={template?.name}
            maxLength={200}
            placeholder={t("app.templates.namePlaceholder")}
            error={problem === "name" ? t("app.templates.nameError") : undefined}
          />
          <Field
            label={t("app.templates.category")}
            name="category"
            defaultValue={template?.category}
            maxLength={100}
            placeholder={t("app.templates.categoryPlaceholder")}
            error={problem === "category" ? t("app.templates.categoryError") : undefined}
          />
        </div>
        <fieldset>
          <legend className="text-sm font-semibold text-ink">
            {t("app.templates.orientation")}
          </legend>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              aria-pressed={orientation === "landscape"}
              onClick={() => setOrientation("landscape")}
              className={choice(orientation === "landscape")}
            >
              {t("app.templates.landscape")}
            </button>
            <button
              type="button"
              aria-pressed={orientation === "portrait"}
              onClick={() => setOrientation("portrait")}
              className={choice(orientation === "portrait")}
            >
              {t("app.templates.portrait")}
            </button>
          </div>
        </fieldset>

        {!template && (
          <>
            <label className="flex items-start gap-3 rounded-xl border border-line px-4 py-3">
              <input
                type="checkbox"
                checked={dual}
                onChange={(event) => setDual(event.target.checked)}
                className="mt-0.5 size-4 accent-[rgb(var(--c-brand-strong))]"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">
                  {t("app.templates.dual")}
                </span>
                <span className="block text-sm text-ink-soft">{t("app.templates.dualHint")}</span>
              </span>
            </label>
            <div className={cn("grid gap-4", dual && "sm:grid-cols-2")}>
              <PictureInput
                label={t(dual ? "app.templates.front" : "app.templates.picture")}
                hint={t("app.templates.pictureHint")}
                file={front}
                onFile={setFront}
              />
              {dual && (
                <PictureInput
                  label={t("app.templates.back")}
                  hint={t("app.templates.pictureHint")}
                  file={back}
                  onFile={setBack}
                />
              )}
            </div>
            {(problem === "front" || problem === "back") && (
              <p className="text-sm font-medium text-destructive" role="alert">
                {t(problem === "front" ? "app.templates.frontError" : "app.templates.backError")}
              </p>
            )}
          </>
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
          type="submit"
          disabled={busy}
          aria-busy={busy}
          className={buttonStyles({ size: "sm" })}
        >
          {busy && (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          )}
          {t(template ? "common.save" : "app.templates.createAndEdit")}
        </button>
      </div>
    </form>
  );
}
