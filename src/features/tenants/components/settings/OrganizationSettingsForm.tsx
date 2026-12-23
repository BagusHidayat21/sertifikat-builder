"use client";

import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { SelectField, TextareaField } from "@/components/app/fields";
import { OrgMark } from "@/components/app/OrgMark";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { useActionDone } from "@/hooks/useActionDone";
import { type SaveOrganizationState, saveOrganization } from "../../actions";
import { organizationTypes } from "../../content";
import { removeTenantLogo, uploadTenantLogo } from "../../storage";

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

interface OrganizationSettingsFormProps {
  tenantId: string;
  slug: string;
  code: string;
  name: string;
  type: string | null;
  description: string | null;
  logoUrl: string | null;
}

/** Name, code, kind, description and logo. The logo is uploaded first; the form saves its address. */
export function OrganizationSettingsForm(props: OrganizationSettingsFormProps) {
  const { t } = useLanguage();
  const [name, setName] = useState(props.name);
  const [code, setCode] = useState(props.code);
  const [type, setType] = useState(props.type ?? "other");
  const [description, setDescription] = useState(props.description ?? "");
  const [logo, setLogo] = useState(props.logoUrl ?? "");
  const [saved, setSaved] = useState({
    name: props.name,
    code: props.code,
    type: props.type ?? "other",
    description: props.description ?? "",
    logo: props.logoUrl ?? "",
  });
  const [uploading, setUploading] = useState(false);
  const pendingLogoPathRef = useRef<string | null>(null);
  const [state, action, pending] = useActionState<SaveOrganizationState, FormData>(
    saveOrganization.bind(null, props.slug),
    {},
  );
  useActionDone(state, () => {
    pendingLogoPathRef.current = null;
    const normalizedCode = code.trim().toUpperCase();
    setCode(normalizedCode);
    setSaved({
      name: name.trim(),
      code: normalizedCode,
      type,
      description: description.trim(),
      logo,
    });
    toast.success(t("app.settings.saved"));
  });

  const isDirty =
    name.trim() !== saved.name.trim() ||
    code.trim().toUpperCase() !== saved.code.trim().toUpperCase() ||
    type !== saved.type ||
    description.trim() !== saved.description.trim() ||
    logo !== saved.logo;

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  useEffect(() => {
    return () => {
      const pendingPath = pendingLogoPathRef.current;
      if (pendingPath) {
        pendingLogoPathRef.current = null;
        void removeTenantLogo(pendingPath);
      }
    };
  }, []);

  function discardPendingLogo() {
    const pendingPath = pendingLogoPathRef.current;
    if (!pendingPath) return;
    pendingLogoPathRef.current = null;
    void removeTenantLogo(pendingPath);
  }

  async function upload(file: File) {
    if (!LOGO_TYPES.includes(file.type)) return toast.error(t("app.settings.logoType"));
    if (file.size > LOGO_MAX_BYTES) return toast.error(t("app.settings.logoSize"));
    setUploading(true);
    try {
      const { path, publicUrl } = await uploadTenantLogo(props.tenantId, file);
      discardPendingLogo();
      pendingLogoPathRef.current = path;
      setLogo(publicUrl);
    } catch {
      toast.error(t("app.settings.logoFailed"));
    } finally {
      setUploading(false);
    }
  }

  const invalid = (field: "name" | "code" | "description" | "logo") =>
    state.invalid?.includes(field);
  const samplePrefix = code.trim().toUpperCase() || "ORG";

  return (
    <form action={action} noValidate className="space-y-5">
      {state.error === "failed" && <FormAlert tone="error">{t("app.error.save")}</FormAlert>}
      {state.error === "forbidden" && (
        <FormAlert tone="error">{t("app.error.forbidden")}</FormAlert>
      )}
      {invalid("logo") && <FormAlert tone="error">{t("app.settings.logoInvalid")}</FormAlert>}

      <div className="flex flex-wrap items-center gap-4">
        {logo ? (
          <Image
            src={logo}
            alt=""
            width={64}
            height={64}
            unoptimized
            className="size-16 rounded-2xl border border-line bg-paper object-contain"
          />
        ) : (
          <span className="[&>*]:size-16 [&>*]:rounded-2xl [&>*]:text-lg">
            <OrgMark name={props.name} logoUrl={null} />
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          <label
            className={buttonStyles({
              variant: "secondary",
              size: "sm",
              className: "cursor-pointer focus-within:ring-2 focus-within:ring-brand",
            })}
          >
            {uploading ? (
              <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <ImagePlus aria-hidden="true" />
            )}
            {t(logo ? "app.settings.logoChange" : "app.settings.logoUpload")}
            <input
              type="file"
              accept={LOGO_TYPES.join(",")}
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
                event.target.value = "";
              }}
            />
          </label>
          {logo && (
            <button
              type="button"
              onClick={() => {
                discardPendingLogo();
                setLogo("");
              }}
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              <Trash2 aria-hidden="true" />
              {t("app.settings.logoRemove")}
            </button>
          )}
        </div>
        <p className="w-full text-sm text-ink-soft">{t("app.settings.logoHint")}</p>
        <input type="hidden" name="logo" value={logo} />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Field
          label={t("app.settings.name")}
          name="name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={100}
          error={invalid("name") ? t("app.settings.nameError") : undefined}
        />
        <SelectField
          label={t("app.settings.type")}
          name="type"
          value={type}
          onChange={(event) => setType(event.target.value)}
        >
          {organizationTypes.map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.label)}
            </option>
          ))}
        </SelectField>
      </div>
      <Field
        label={t("app.settings.code")}
        name="code"
        required
        value={code}
        onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
        maxLength={10}
        className="md:max-w-xs"
        hint={t("app.settings.codeHint", { example: `${samplePrefix}-261223-001` })}
        error={
          state.error === "codeTaken"
            ? t("app.settings.codeTaken")
            : invalid("code")
              ? t("app.settings.codeError")
              : undefined
        }
      />
      <TextareaField
        label={t("app.settings.description")}
        name="description"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        maxLength={500}
        rows={3}
        hint={t("app.settings.descriptionHint")}
        error={invalid("description") ? t("app.recipients.error.tooLong") : undefined}
      />
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        {isDirty && (
          <span className="rounded-full bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning">
            {t("app.settings.unsaved")}
          </span>
        )}
        <button
          type="submit"
          disabled={!isDirty || pending || uploading}
          aria-busy={pending}
          className={buttonStyles({ size: "sm" })}
        >
          {pending && (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          )}
          {t("app.settings.save")}
        </button>
      </div>
    </form>
  );
}
