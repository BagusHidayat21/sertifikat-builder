import type { Metadata } from "next";
import { AboutContent } from "@/features/info";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Certify, the platform for creating, sending and verifying digital certificates.",
};

export default function Page() {
  return <AboutContent />;
}
