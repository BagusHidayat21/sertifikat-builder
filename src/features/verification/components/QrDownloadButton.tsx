"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { qrDownloadFileName } from "../share-helpers";

interface QrDownloadButtonProps {
  qrSvg: string;
  certificateNo: string;
}

const PNG_SIZE = 512;
const PADDING = 32;

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Renders the verification QR SVG into a crisp 512x512 PNG with a white quiet zone
 * and downloads it for printing, slides, or CVs.
 */
export function QrDownloadButton({ qrSvg, certificateNo }: QrDownloadButtonProps) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  async function handleDownload() {
    if (busy) return;
    setBusy(true);
    try {
      const svgBlob = new Blob([qrSvg], { type: "image/svg+xml;charset=utf-8" });
      const svgUrl = URL.createObjectURL(svgBlob);
      try {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("QR SVG decode failed"));
          img.src = svgUrl;
        });

        const canvas = document.createElement("canvas");
        canvas.width = PNG_SIZE;
        canvas.height = PNG_SIZE;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas context unavailable");

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, PNG_SIZE, PNG_SIZE);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, PADDING, PADDING, PNG_SIZE - PADDING * 2, PNG_SIZE - PADDING * 2);

        const pngBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/png"),
        );
        if (!pngBlob) throw new Error("PNG export failed");
        triggerBlobDownload(pngBlob, qrDownloadFileName(certificateNo));
      } finally {
        URL.revokeObjectURL(svgUrl);
      }
    } catch {
      toast.error(t("checkPage.downloadFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      disabled={busy}
      className={buttonStyles({ variant: "ghost", size: "sm", className: "-ml-2 mt-1.5 h-8" })}
    >
      <Download className="size-3.5" aria-hidden="true" />
      {t("checkPage.share.downloadQr")}
    </button>
  );
}
