import type { Metadata } from "next";
import { FaqContent } from "@/features/info";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Frequently asked questions about creating, sending and verifying digital certificates with Certify.",
};

export default function Page() {
  return <FaqContent />;
}
