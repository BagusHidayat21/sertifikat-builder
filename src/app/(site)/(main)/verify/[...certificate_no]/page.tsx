import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getT } from "@/contexts/language/server";
import { CertificateCheck, certificateVerifyCode, checkPath } from "@/features/verification";
import { lookupPublicCertificates } from "@/features/verification/server";

type Props = PageProps<"/verify/[...certificate_no]">;

/** Certificate numbers may contain "/" (e.g. CERT/2025/001), hence the catch-all segment. */
async function identifierFrom(params: Props["params"]): Promise<string> {
  const { certificate_no } = await params;
  return certificate_no.join("/");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const lookup = await lookupPublicCertificates(await identifierFrom(params));
  if (lookup.kind === "multiple") {
    return {
      title: t("searchPage.multiple.title", { count: lookup.certificates.length }),
      robots: { index: false, follow: false },
    };
  }
  if (lookup.kind === "none") {
    return { title: t("checkPage.notFound.title"), robots: { index: false } };
  }

  const certificate = lookup.certificate;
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
      url: checkPath(certificateVerifyCode(certificate)),
      images: certificate.certificate_image_url ? [certificate.certificate_image_url] : undefined,
    },
  };
}

export default async function CheckPage({ params }: Props) {
  const identifier = await identifierFrom(params);
  const lookup = await lookupPublicCertificates(identifier);
  if (lookup.kind === "multiple") {
    redirect(`/search?q=${encodeURIComponent(identifier)}`);
  }
  if (lookup.kind === "none") notFound();
  return <CertificateCheck certificate={lookup.certificate} checkedAt={new Date()} />;
}
