"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";
import { downloadFile } from "@/lib/utils/download-file";

/** Only what the buttons need, not the whole certificate row. */
export interface DownloadableCertificate {
  certificateNo: string;
  recipientName: string;
  imageUrl: string | null;
  backImageUrl: string | null;
  pdfUrl: string | null;
}

type Busy = "pdf" | "png" | null;

/** Fetches an image as a data URL plus its pixel size, for jsPDF. */
async function loadImage(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Image request failed: ${response.status}`);
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  const bitmap = await createImageBitmap(blob);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return { dataUrl, size, format: blob.type.includes("png") ? "PNG" : "JPEG" };
}

/**
 * Buttons of the check page: download as PDF or PNG, copy the link, share.
 * A sharp vector PDF made at generation time is used when there is one; otherwise the PDF is
 * built in the browser from the images (one A4 page per side).
 */
export function useCertificateActions(certificate: DownloadableCertificate, pageUrl: string) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState<Busy>(null);
  const baseName = certificate.certificateNo.replace(/[^\w.-]+/g, "-") || "certificate";

  async function run(kind: Exclude<Busy, null>, task: () => Promise<void>) {
    setBusy(kind);
    try {
      await task();
    } catch (error) {
      console.error(`Certificate ${kind} download failed:`, error);
      toast.error(t("checkPage.downloadFailed"));
    } finally {
      setBusy(null);
    }
  }

  const downloadPdf = () =>
    run("pdf", async () => {
      if (certificate.pdfUrl) {
        await downloadFile(certificate.pdfUrl, `${baseName}.pdf`);
        return;
      }
      if (!certificate.imageUrl) throw new Error("No certificate image");
      const { jsPDF } = await import("jspdf");
      const pages = [certificate.imageUrl, certificate.backImageUrl].filter(
        (url): url is string => !!url,
      );
      let doc: InstanceType<typeof jsPDF> | null = null;
      for (const url of pages) {
        const image = await loadImage(url);
        const orientation = image.size.width >= image.size.height ? "landscape" : "portrait";
        if (!doc) doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
        else doc.addPage("a4", orientation);
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const scale = Math.min(pageWidth / image.size.width, pageHeight / image.size.height);
        const width = image.size.width * scale;
        const height = image.size.height * scale;
        doc.addImage(
          image.dataUrl,
          image.format,
          (pageWidth - width) / 2,
          (pageHeight - height) / 2,
          width,
          height,
          undefined,
          "FAST",
        );
      }
      doc?.save(`${baseName}.pdf`);
    });

  const downloadPng = () =>
    run("png", async () => {
      if (!certificate.imageUrl) throw new Error("No certificate image");
      await downloadFile(certificate.imageUrl, `${baseName}.png`);
      if (certificate.backImageUrl) {
        await downloadFile(certificate.backImageUrl, `${baseName}-2.png`);
      }
    });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(pageUrl);
      toast.success(t("checkPage.linkCopied"));
    } catch {
      toast.error(t("checkPage.copyFailed"));
    }
  }

  async function share() {
    if (!navigator.share) return copyLink();
    try {
      await navigator.share({
        title: t("checkPage.shareTitle", { name: certificate.recipientName }),
        url: pageUrl,
      });
    } catch (error) {
      // Closing the share sheet is not an error.
      if ((error as Error).name !== "AbortError") await copyLink();
    }
  }

  return { busy, downloadPdf, downloadPng, copyLink, share };
}
