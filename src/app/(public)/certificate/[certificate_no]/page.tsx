import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicCertificate } from "@/features/verification/server";
import { CertificateDetailView } from "@/features/verification/components/CertificateDetailView";

type Props = PageProps<"/certificate/[certificate_no]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { certificate_no } = await params;
  const certificate = await getPublicCertificate(certificate_no);
  if (!certificate) return { title: "Certificate Not Found", robots: { index: false } };

  return {
    title: certificate.name
      ? `${certificate.certificate_no} - ${certificate.name}`
      : certificate.certificate_no,
    // Certificates carry people's names: reachable by link, never indexed.
    robots: { index: false, follow: false },
  };
}

export default async function CertificatePage({ params }: Props) {
  const { certificate_no } = await params;
  const certificate = await getPublicCertificate(certificate_no);
  if (!certificate) notFound();
  return <CertificateDetailView certificate={certificate} />;
}
