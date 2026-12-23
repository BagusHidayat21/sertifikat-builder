import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getT } from "@/contexts/language/server";
import { CertificateCheck, checkPath } from "@/features/verification";
import { getPublicCertificate } from "@/features/verification/server";

type Props = PageProps<"/verify/[...certificate_no]">;

/** Certificate numbers may contain "/" (e.g. CERT/2025/001), hence the catch-all segment. */
async function identifierFrom(params: Props["params"]): Promise<string> {
  const { certificate_no } = await params;
  return certificate_no.join("/");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const certificate = await getPublicCertificate(await identifierFrom(params));
  if (!certificate) return { title: t("checkPage.notFound.title"), robots: { index: false } };

  const name = certificate.members?.name || certificate.name;
  const title = t("checkPage.metaTitle", { name });
  return {
    title,
    description: t("checkPage.metaDescription", { number: certificate.certificate_no }),
    // Certificates carry people's names: reachable by link, never indexed.
    robots: { index: false, follow: false },
    openGraph: {
      title,
      type: "website",
      url: checkPath(certificate.certificate_no),
      images: certificate.certificate_image_url ? [certificate.certificate_image_url] : undefined,
    },
  };
}

export default async function CheckPage({ params }: Props) {
  const certificate = await getPublicCertificate(await identifierFrom(params));
  if (!certificate) notFound();
  return <CertificateCheck certificate={certificate} checkedAt={new Date()} />;
}
