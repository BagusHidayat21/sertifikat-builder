import { notFound, redirect } from "next/navigation";
import { certificateVerifyCode, checkPath } from "@/features/verification";
import { getPublicCertificateByShortId } from "@/features/verification/server";

/**
 * Short links: src/proxy.ts sends /c/{id} here, and this page resolves the legacy UUID public_id or
 * the compact XID to the canonical /verify/{check_number} on the server, without a client round trip.
 */
export default async function ShortLinkRedirectPage({ params }: PageProps<"/c/redirect/[id]">) {
  const { id } = await params;
  const certificate = await getPublicCertificateByShortId(id);
  if (!certificate?.certificate_no) notFound();
  redirect(checkPath(certificateVerifyCode(certificate)));
}
