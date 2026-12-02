import type { Metadata } from "next";
import { CategoriesContent } from "@/features/info";

export const metadata: Metadata = {
  title: "Categories",
  description: "Certificate categories supported by Certify.",
};

export default function Page() {
  return <CategoriesContent />;
}
