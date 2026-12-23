/**
 * The print version of issued certificates, for pre-printed blank paper: each certificate is drawn
 * again from its stored render data with the template's current layout, by the issuing renderer in
 * `print` mode (same page size and positions as the full PDF, without the paper's own design).
 * Made on demand in the browser and never stored. Owners and managers only (see canDownloadPrint);
 * the data itself is guarded by RLS (render data is readable by the organization's members only).
 */

import { getTemplatesByIds, type Template } from "@/features/templates";
import type { CertificatePdfPage } from "@/lib/render/pdf/certificate-pdf";
import { resolvePrintSettings } from "@/lib/render/print-mode";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import {
  inNumberOrder,
  printDocuments,
  type PdfExportMode,
  type PrintColorMode,
  type PrintFileSuffix,
  type PrintSides,
  type PrintSource,
} from "./print-plan";
import { getCertificatesByIds } from "./queries";
import { getRenderDataMany } from "./render-data";
import { buildRerenderPlan, type RerenderPlan, rerenderBlocker } from "./rerender";
import type { Certificate, CertificateRenderData } from "./types";

export interface PrintPdfFile {
  /** File suffix ("depan" | "belakang"), or undefined for a combined duplex PDF. */
  suffix?: PrintFileSuffix;
  bytes: Uint8Array;
  pages: number;
}

export interface PrintJobResult {
  files: PrintPdfFile[];
  pages: number;
  /** Numbers of certificates that could not be drawn again (no render data, template gone). */
  skipped: string[];
}

async function loadTemplates(certificates: Certificate[]) {
  const ids = [...new Set(certificates.map((c) => c.template_id).filter(Boolean))] as string[];
  const fetched = await getTemplatesByIds(ids).catch(() => [] as Template[]);
  const map = new Map<string, { template: Template | null; layout: TemplateLayoutConfig | null }>();
  for (const template of fetched) {
    map.set(template.id, { template, layout: template.layout_config ?? null });
  }
  return map;
}

function planFor(
  certificate: Certificate,
  template: Template,
  layout: TemplateLayoutConfig,
  renderData: CertificateRenderData,
  mode: PdfExportMode,
): Promise<RerenderPlan> {
  return buildRerenderPlan({
    certificate,
    template,
    layout,
    renderData,
    // Print version for pre-printed paper stays blank for wet-ink signing (no digital signatures).
    includeSignatures: mode === "print" ? false : undefined,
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

/** One or two PDFs (separate front & back) of the given certificates, in certificate number order. */
export async function renderPrintJob(
  certificateIds: readonly string[],
  sides: PrintSides,
  onProgress?: (done: number, total: number) => void,
  mode: PdfExportMode = "print",
  colorMode: PrintColorMode = "template",
): Promise<PrintJobResult> {
  const certificates = inNumberOrder(await getCertificatesByIds(certificateIds));
  const [renderData, templates] = await Promise.all([
    getRenderDataMany(certificates.map((c) => c.id)),
    loadTemplates(certificates),
  ]);

  const skipped: string[] = [];
  const prepared = new Map<
    string,
    { front: CertificatePdfPage; back: CertificatePdfPage | null }
  >();
  const sources: PrintSource[] = [];

  for (const certificate of certificates) {
    const data = renderData.get(certificate.id) ?? null;
    const { template = null, layout = null } = templates.get(certificate.template_id ?? "") ?? {};
    if (rerenderBlocker({ renderData: data, template, layout }) || !template || !layout || !data) {
      skipped.push(certificate.certificate_no);
      continue;
    }
    const plan = await planFor(certificate, template, layout, data, mode);
    const baseSettings = resolvePrintSettings(layout.print);
    const settings =
      mode === "print" && colorMode !== "template"
        ? { ...baseSettings, forceMonochrome: colorMode === "monochrome" }
        : baseSettings;
    const page = (side: "certificate" | "score", params: RerenderPlan["front"]) => ({
      ...params,
      background: layout.pdfBackground?.[side] ?? null,
      page: layout.page,
      backgroundLayer: settings.background[side],
      print: settings,
    });
    // Full mode includes any existing back page; print mode only includes back when something is printed on it.
    const backPrinted =
      Boolean(plan.back) &&
      (mode === "full" || plan.backHasLayers || settings.background.score === "overlay");
    prepared.set(certificate.id, {
      front: page("certificate", plan.front),
      back: backPrinted && plan.back ? page("score", plan.back) : null,
    });
    sources.push({ certificateId: certificate.id, hasBack: backPrinted });
  }

  const plans = printDocuments(sources, sides);
  const totalPages = plans.reduce((sum, item) => sum + item.pages.length, 0);
  if (totalPages === 0) return { files: [], pages: 0, skipped };

  const { renderCertificatePdf } = await import("@/lib/render/pdf/certificate-pdf");
  const files: PrintPdfFile[] = [];
  let completed = 0;

  for (const plan of plans) {
    const pdfPages = plan.pages
      .map(({ certificateId, side }) => {
        const entry = prepared.get(certificateId);
        if (!entry) return null;
        return side === "score" ? entry.back : entry.front;
      })
      .filter((p): p is CertificatePdfPage => Boolean(p));
    if (pdfPages.length === 0) continue;
    const offset = completed;
    const label = mode === "full" ? "Certify PDF" : "Certify print";
    const title = plan.suffix ? `${label} (${plan.suffix})` : label;
    const bytes = await renderCertificatePdf(
      pdfPages,
      { title },
      { mode, onProgress: (done) => onProgress?.(offset + done, totalPages) },
    );
    completed += pdfPages.length;
    files.push({ suffix: plan.suffix, bytes, pages: pdfPages.length });
  }

  return { files, pages: completed, skipped };
}
