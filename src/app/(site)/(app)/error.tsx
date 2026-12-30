"use client";

import { SegmentErrorView } from "@/components/site/SegmentErrorView";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <SegmentErrorView
      error={error}
      retry={retry}
      layout="standalone"
      primaryHref="/dashboard"
      primaryLabelKey="status.goDashboard"
    />
  );
}
