"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Client behaviour of /certificate/[certificate_no]. The certificate is loaded on the server
 * (features/verification/server.ts); this hook only manages the image preview and navigation.
 */
export function useCertificateDetailPage() {
  const router = useRouter();
  const [imagePreviewOpen, setImagePreviewOpen] = useState(false);

  // Close the image preview with Escape.
  useEffect(() => {
    if (!imagePreviewOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setImagePreviewOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [imagePreviewOpen]);

  return { imagePreviewOpen, setImagePreviewOpen, router };
}
