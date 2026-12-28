"use client";

import { SegmentErrorView } from "@/components/site/SegmentErrorView";

export default function SiteError({ error, retry }: { error: unknown; retry: () => void }) {
  return <SegmentErrorView error={error} retry={retry} layout="embedded" />;
}
