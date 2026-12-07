/**
 * features/certificates/index.ts  — public barrel
 * Single import point for the certificates feature.
 */
export type {
  Certificate,
  SearchFilters,
  PublicSearchFilters,
  CreateCertificateData,
  UpdateCertificateData,
  TextLayer,
} from "./types";
export {
  getCertificates,
  getCertificate,
  getCertificateByNumber,
  getExistingCertificateNumbers,
  getCertificateByXID,
  getCertificateByPublicId,
  getCertificatesByMember,
  getCertificatesByCategory,
  getCertificatesByTemplate,
  searchCertificates,
  advancedSearchCertificates,
  publicSearchCertificates,
  getCertificateCategories,
} from "./queries";
export type { CreateCertificateOptions } from "./mutations";
export {
  createCertificate,
  updateCertificate,
  deleteCertificate,
  isCertificateNumberAvailable,
  isCheckNumberAvailable,
} from "./mutations";
export {
  generatePublicId,
  generateCertificateNumber,
  generateCheckNumber,
  getCurrentUserTenantRoleForCertificate,
  invalidateCertificatesCache,
} from "./service";
