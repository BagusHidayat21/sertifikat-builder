import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { IssueWizard } from "@/features/certificates/components/issue/wizard/IssueWizard";
import { listIssueRecipients } from "@/features/members/server";
import { listIssueTemplates } from "@/features/templates/server";
import { requireOrganization } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.action.issue") };
}

const SOURCES = ["list", "excel", "paste", "manual"] as const;

/** Issue certificates: template, recipients, details, review, then progress, on one page. */
export default async function NewIssuePage({
  params,
  searchParams,
}: PageProps<"/org/[org]/penerbitan/baru">) {
  const [{ org }, query] = await Promise.all([params, searchParams]);
  const organization = await requireOrganization(org);
  const [t, templates, members] = await Promise.all([
    getT(),
    listIssueTemplates(organization.id),
    listIssueRecipients(organization.id),
  ]);
  // ?template=<id> from a template card (opens on Recipients), ?sumber=<source> optional.
  const template = z.uuid().safeParse(query.template);
  const source = z.enum(SOURCES).safeParse(query.sumber);
  const chosen = template.success && templates.some((item) => item.template.id === template.data);

  return (
    <>
      <AppPageHeader
        title={t("app.action.issue")}
        description={t("app.issue.pageLead")}
        actions={
          <Link
            href={orgHref(organization.slug, "penerbitan")}
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            <ArrowLeft aria-hidden="true" />
            {t("app.issue.backToIssues")}
          </Link>
        }
      />
      <IssueWizard
        tenantId={organization.id}
        slug={organization.slug}
        templates={templates.map((item) => item.template)}
        options={templates.map(({ template: item, image }) => ({
          id: item.id,
          name: item.name,
          category: item.category,
          image,
          dual: Boolean(item.is_dual_template),
        }))}
        members={members}
        initialTemplateId={chosen ? template.data : templates[0]?.template.id}
        templateChosen={chosen}
        initialSource={source.success ? source.data : "list"}
        hrefs={{
          issue: orgHref(organization.slug, "penerbitan"),
          templates: orgHref(organization.slug, "template"),
          recipients: orgHref(organization.slug, "penerima"),
          certificates: orgHref(organization.slug, "sertifikat"),
        }}
      />
    </>
  );
}
