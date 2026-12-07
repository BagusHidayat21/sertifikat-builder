/**
 * features/templates/index.ts  — public barrel
 */
export type { Template, CreateTemplateData, UpdateTemplateData } from "./types";
export {
  getTemplates,
  getTemplatesForTenant,
  getTemplate,
  getTemplatesByIds,
  getTemplateLayout,
  isTemplateReadyForQuickGenerate,
} from "./queries";
export { createTemplate, updateTemplate, deleteTemplate } from "./mutations";
export {
  uploadTemplateImage,
  uploadOriginalImage,
  getTemplateImageUrl,
  getTemplateScoreImageUrl,
  getTemplatePreviewUrl,
  saveTemplateLayout,
  clearTemplateLayout,
} from "./service";
export { useTemplatePreview } from "./hooks/useTemplatePreview";
export type { PreviewSideInput, RenderedSide } from "./hooks/useTemplatePreview";
