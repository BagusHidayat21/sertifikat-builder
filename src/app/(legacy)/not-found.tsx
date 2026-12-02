import type { Metadata } from "next";
import { StatusScreen } from "@/components/layout/StatusScreen";

export const metadata: Metadata = {
  title: "404",
  robots: { index: false },
};

export default function NotFound() {
  return <StatusScreen variant="notFound" />;
}
