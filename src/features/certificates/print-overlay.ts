/**
 * The print version of issued certificates, for pre-printed blank paper: each certificate is drawn
 * again from its stored render data with the template's current layout, by the issuing renderer in
 * `print` mode (same page size and positions as the full PDF, without the paper's own design).
 * Made on demand in the browser and never stored. Owners and managers only (see canDownloadPrint);
 * the data itself is guarded by RLS (render data is readable by the organization's members only).
 */

import { getTemplate, getTemplateLayout, type Template } from "@/features/templates";
import type { CertificatePdfPage } from "@/lib/render/pdf/certificate-pdf";
import { resolvePrintSettings } from "@/lib/render/print-mode";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import { inNumberOrder, printPages, type PrintSides } from "./print-plan";
import { getCertificatesByIds } from "./queries";
import { getRenderDataMany } from "./render-data";
import { buildRerenderPlan, type RerenderPlan, rerenderBlocker } from "./rerender";
import type { Certificate, CertificateRenderData } from "./types";

/** Ids per request: long `in (...)` lists make URLs some proxies refuse. */
const CHUNK = 100;

export interface PrintJobResult {
  bytes: Uint8Array;
  pages: number;
  /** Numbers of certificates that could not be drawn again (no render data, template gone). */
  skipped: string[];
}

async function inChunks<T>(ids: readonly string[], load: (part: string[]) => Promise<T[]>) {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) out.push(...(await load(ids.slice(i, i + CHUNK))));
  return out;
}

async function loadTemplates(certificates: Certificate[]) {
  const ids = [...new Set(certificates.map((c) => c.template_id).filter(Boolean))] as string[];
  const entries = await Promise.all(
    ids.map(async (id) => {
      const template = await getTemplate(id).catch(() => null);
      const layout = template ? await getTemplateLayout(id).catch(() => null) : null;
      return [id, { template, layout }] as const;
    }),
  );
  return new Map<string, { template: Template | null; layout: TemplateLayoutConfig | null }>(
    entries,
  );
}

function planFor(
  certificate: Certificate,
  template: Template,
  layout: TemplateLayoutConfig,
  renderData: CertificateRenderData,
): Promise<RerenderPlan> {
  return buildRerenderPlan({
    certificate,
    template,
    layout,
    renderData,
    // Nothing is edited: the certificate as it stands.
    edits: {
      certificate_no: certificate.certificate_no,
      name: certificate.name,
      description: certificate.description ?? "",
      issue_date: certificate.issue_date,
      expired_date: certificate.expired_date ?? "",
    },
  });
}

/** One PDF with the print version of the given certificates, in certificate number order. */
export async function renderPrintJob(
  certificateIds: readonly string[],
  sides: PrintSides,
  onProgress?: (done: number, total: number) => void,
): Promise<PrintJobResult> {
  const certificates = inNumberOrder(await inChunks(certificateIds, getCertificatesByIds));
  const renderData = new Map<string, CertificateRenderData>();
  for (let i = 0; i < certificates.length; i += CHUNK) {
    const part = await getRenderDataMany(certificates.slice(i, i + CHUNK).map((c) => c.id));
    part.forEach((value, key) => renderData.set(key, value));
  }
  const templates = await loadTemplates(certificates);

  const skipped: string[] = [];
  const sources: CertificatePdfPage[][] = [];
  for (const certificate of certificates) {
    const data = renderData.get(certificate.id) ?? null;
    const { template = null, layout = null } = templates.get(certificate.template_id ?? "") ?? {};
    if (rerenderBlocker({ renderData: data, template, layout }) || !template || !layout || !data) {
      skipped.push(certificate.certificate_no);
      continue;
    }
    const plan = await planFor(certificate, template, layout, data);
    const settings = resolvePrintSettings(layout.print);
    const page = (side: "certificate" | "score", params: RerenderPlan["front"]) => ({
      ...params,
      background: layout.pdfBackground?.[side] ?? null,
      page: layout.page,
      backgroundLayer: settings.background[side],
      print: settings,
    });
    // The back is worth a page when something is printed on it.
    const backPrinted =
      Boolean(plan.back) && (plan.backHasLayers || settings.background.score === "overlay");
    const order = printPages([{ certificateId: certificate.id, hasBack: backPrinted }], sides);
    sources.push(
      order.map(({ side }) =>
        side === "score" && plan.back ? page("score", plan.back) : page("certificate", plan.front),
      ),
    );
  }

  const pages = sources.flat();
  if (pages.length === 0) return { bytes: new Uint8Array(), pages: 0, skipped };
  const { renderCertificatePdf } = await import("@/lib/render/pdf/certificate-pdf");
  const bytes = await renderCertificatePdf(
    pages,
    { title: "Certify print" },
    { mode: "print", onProgress },
  );
  return { bytes, pages: pages.length, skipped };
}
