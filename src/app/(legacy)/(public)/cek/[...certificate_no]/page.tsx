import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicCertificate } from "@/features/verification/server";
import { CekView } from "@/features/verification/components/CekView";

type Props = PageProps<"/cek/[...certificate_no]">;

/** Certificate numbers may contain "/" (e.g. CERT/2025/001), hence the catch-all segment. */
async function identifierFrom(params: Props["params"]): Promise<string> {
  const { certificate_no } = await params;
  return certificate_no.join("/");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const certificate = await getPublicCertificate(await identifierFrom(params));
  if (!certificate) return { title: "Certificate Not Found", robots: { index: false } };

  const title = certificate.name ? `Certificate - ${certificate.name}` : "Certificate Verification";
  return {
    title,
    description: `Verified certificate ${certificate.certificate_no}`,
    // Certificates carry people's names: reachable by link, never indexed.
    robots: { index: false, follow: false },
    openGraph: {
      title,
      type: "website",
      url: `/cek/${certificate.certificate_no}`,
      images: certificate.certificate_image_url ? [certificate.certificate_image_url] : undefined,
    },
  };
}

export default async function CekPage({ params }: Props) {
  const certificate = await getPublicCertificate(await identifierFrom(params));
  if (!certificate) notFound();
  return <CekView certificate={certificate} />;
}
