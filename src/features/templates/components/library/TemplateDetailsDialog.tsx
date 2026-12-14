"use client";

import { Loader2 } from "lucide-react";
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
import { createTemplate, updateTemplateDetails } from "../../actions";
import {
  TEMPLATE_IMAGE_MAX_BYTES,
  TEMPLATE_IMAGE_TYPES,
  TemplatePictureInput,
  uploadTemplatePicture,
} from "./TemplatePictureInput";

export interface TemplateDetails {
  id: string;
  name: string;
  category: string;
  orientation: "landscape" | "portrait";
  dual?: boolean;
  image?: string | null;
  scoreImage?: string | null;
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
      size="lg"
    >
      <DetailsForm {...props} onDone={() => props.onOpenChange(false)} />
    </AppDialog>
  );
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
  const [dual, setDual] = useState(Boolean(template?.dual));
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
      for (const file of [front, back]) {
        if (
          file &&
          (!TEMPLATE_IMAGE_TYPES.includes(file.type) || file.size > TEMPLATE_IMAGE_MAX_BYTES)
        ) {
          return setProblem("file");
        }
      }
      setProblem(null);
      setBusy(true);
      const uploadedNames: string[] = [];
      try {
        const frontName = front ? await uploadTemplatePicture(front) : undefined;
        if (frontName) uploadedNames.push(frontName);
        const backName = dual && back ? await uploadTemplatePicture(back) : undefined;
        if (backName) uploadedNames.push(backName);
        const { ok } = await updateTemplateDetails(slug, template.id, {
          ...details,
          ...(frontName ? { front: frontName } : {}),
          ...(backName ? { back: backName } : {}),
        });
        if (!ok) throw new Error("update");
        toast.success(t("app.templates.saved"));
        return onDone();
      } catch {
        if (uploadedNames.length > 0) {
          supabaseClient.storage
            .from("templates")
            .remove(uploadedNames)
            .catch((err) => console.error("[templates] failed update cleanup error:", err));
        }
        setProblem("failed");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!front) return setProblem("front");
    if (dual && !back) return setProblem("back");
    for (const file of [front, back]) {
      if (
        file &&
        (!TEMPLATE_IMAGE_TYPES.includes(file.type) || file.size > TEMPLATE_IMAGE_MAX_BYTES)
      ) {
        return setProblem("file");
      }
    }
    setProblem(null);
    setBusy(true);
    const uploadedNames: string[] = [];
    try {
      const frontName = await uploadTemplatePicture(front);
      uploadedNames.push(frontName);
      const backName = dual && back ? await uploadTemplatePicture(back) : null;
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

        {!template ? (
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
              <TemplatePictureInput
                label={t(dual ? "app.templates.front" : "app.templates.picture")}
                hint={t("app.templates.pictureHint")}
                file={front}
                onFile={setFront}
              />
              {dual && (
                <TemplatePictureInput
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
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-ink-soft">{t("app.templates.replacePictureHint")}</p>
            <div className={cn("grid gap-4", dual && "sm:grid-cols-2")}>
              <TemplatePictureInput
                label={t(dual ? "app.templates.front" : "app.templates.picture")}
                hint={t("app.templates.keepCurrentPicture")}
                file={front}
                initialSrc={template.image}
                onFile={setFront}
              />
              {dual && (
                <TemplatePictureInput
                  label={t("app.templates.back")}
                  hint={t("app.templates.keepCurrentPicture")}
                  file={back}
                  initialSrc={template.scoreImage}
                  onFile={setBack}
                />
              )}
            </div>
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
