"use client";

import { Camera, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/app/UserAvatar";
import { useLanguage } from "@/contexts/language";
import type { TranslationKey } from "@/contexts/language/config";
import { useAvatarCrop } from "@/features/auth";
import { authFetch } from "@/lib/api/auth-fetch";
import { AvatarCropModal } from "../AvatarCropModal";

interface AvatarUploaderProps {
  profileId: string;
  name: string;
  avatarUrl: string | null;
  /** Name and address, shown between the photo and its buttons. */
  children: ReactNode;
}

/**
 * The account photo with "change" and "remove". A new photo is cropped in the browser, uploaded
 * to the `profile` bucket, and saved right away through PATCH /api/profile (no separate save).
 */
export function AvatarUploader({ profileId, name, avatarUrl, children }: AvatarUploaderProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const translate = (key: string) => t(key as TranslationKey);

  async function saveAvatar(url: string) {
    setSaving(true);
    try {
      const response = await authFetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_url: url }),
      });
      if (!response.ok) {
        toast.error(t("app.error.save"));
        return false;
      }
      router.refresh();
      return true;
    } catch {
      toast.error(t("app.error.save"));
      return false;
    } finally {
      setSaving(false);
    }
  }

  const {
    fileInputRef,
    canvasRef,
    uploadingAvatar,
    showAvatarModal,
    setShowAvatarModal,
    tempImageUrl,
    imageScale,
    setImageScale,
    imageRotation,
    setImageRotation,
    imagePosition,
    setImagePosition,
    isDragging,
    handleFileSelect,
    handleAvatarConfirm,
    handleAvatarCancel,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
  } = useAvatarCrop(profileId, translate, saveAvatar);
  const busy = saving || uploadingAvatar;

  async function removeAvatar() {
    if (await saveAvatar("")) toast.success(t("app.account.photo.removed"));
  }

  return (
    <>
      <div className="relative shrink-0">
        <UserAvatar name={name} avatarUrl={avatarUrl} size="lg" />
        {busy && (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-ink/50 text-paper">
            <Loader2
              className="size-5 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="sr-only">{t("app.account.photo.saving")}</span>
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">{children}</div>

      <div className="flex flex-wrap items-center gap-1.5">
        <input
          ref={fileInputRef}
          id="account-photo"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) handleFileSelect(file);
            event.target.value = "";
          }}
        />
        <label
          htmlFor="account-photo"
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-sm font-semibold text-ink transition-colors hover:bg-surface focus-within:outline focus-within:outline-2 focus-within:outline-brand has-[:disabled]:pointer-events-none has-[:disabled]:opacity-60"
        >
          <Camera className="size-4" aria-hidden="true" />
          {t("app.account.photo.change")}
        </label>
        {avatarUrl && (
          <button
            type="button"
            onClick={() => void removeAvatar()}
            disabled={busy}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-danger transition-colors hover:bg-danger/10 disabled:pointer-events-none disabled:opacity-60"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            {t("app.account.photo.remove")}
          </button>
        )}
      </div>

      <AvatarCropModal
        t={translate}
        showAvatarModal={showAvatarModal}
        setShowAvatarModal={setShowAvatarModal}
        tempImageUrl={tempImageUrl}
        uploadingAvatar={uploadingAvatar}
        imageScale={imageScale}
        setImageScale={setImageScale}
        imageRotation={imageRotation}
        setImageRotation={setImageRotation}
        imagePosition={imagePosition}
        setImagePosition={setImagePosition}
        isDragging={isDragging}
        handleAvatarConfirm={() => void handleAvatarConfirm()}
        handleAvatarCancel={handleAvatarCancel}
        handleMouseDown={handleMouseDown}
        handleMouseMove={handleMouseMove}
        handleMouseUp={handleMouseUp}
      />
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
    </>
  );
}
