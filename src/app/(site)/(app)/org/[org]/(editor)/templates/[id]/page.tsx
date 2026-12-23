import type { Metadata, Route } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { orgHref } from "@/components/app/nav";
import { getT } from "@/contexts/language/server";
import { TemplateEditor } from "@/features/templates/components/editor-frame/TemplateEditor";
import { getTemplateCard } from "@/features/templates/server";
import { getOrganizationSettings } from "@/features/tenants/server";
import { requireOrganization, requireViewer } from "@/lib/auth/session";

export async function generateMetadata({
  params,
}: PageProps<"/org/[org]/templates/[id]">): Promise<Metadata> {
  const [{ org, id }, t] = await Promise.all([params, getT()]);
  const organization = await requireOrganization(org);
  const template = await getTemplateCard(organization.id, id);
  return {
    title: template ? t("app.editor.metaTitle", { name: template.name }) : t("app.nav.templates"),
  };
}

/**
 * The layout editor, full screen (outside the sidebar frame). The template must belong to the
 * organization; the editor itself then loads it in the browser.
 */
export default async function TemplateEditorPage({
  params,
}: PageProps<"/org/[org]/templates/[id]">) {
  const { org, id } = await params;
  await requireViewer(`${orgHref(org, "templates")}/${id}`);
  const organization = await requireOrganization(org);
  const [template, orgSettings, t] = await Promise.all([
    getTemplateCard(organization.id, id),
    getOrganizationSettings(organization.id),
    getT(),
  ]);
  if (!template) notFound();
  // Canonicalize legacy UUID URLs to the human-readable template slug.
  if (z.uuid().safeParse(id).success && template.slug && template.slug !== id) {
    redirect(`${orgHref(organization.slug, "templates")}/${template.slug}` as Route);
  }

  return (
    <TemplateEditor
      slug={organization.slug}
      tenantCode={orgSettings?.code}
      templateId={template.id}
      exitHref={orgHref(organization.slug, "templates")}
      labels={{
        back: t("app.editor.back"),
        duplicate: t("app.templates.duplicate"),
        duplicating: t("app.templates.duplicating"),
        exportJson: t("app.editor.exportJson"),
        importJson: t("app.editor.importJson"),
        moreActions: t("app.editor.moreActions"),
        preview: t("configure.preview"),
        save: t("configure.save"),
        saving: t("configure.saving"),
        loading: t("app.editor.loading"),
        hint: t("app.editor.hint"),
        undo: t("app.editor.undo"),
        redo: t("app.editor.redo"),
        unsaved: t("app.editor.unsaved"),
        saved: t("app.editor.saved"),
        leaveTitle: t("app.editor.leaveTitle"),
        leaveBody: t("app.editor.leaveBody"),
        leaveConfirm: t("app.editor.leaveConfirm"),
      }}
    />
  );
}
