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
  IssueDateFormat,
  IssueGenerateParams,
} from "./types";
export { ISSUE_DATE_FORMATS } from "./types";
export {
  getCertificate,
  getCertificatesByIds,
  getCertificateByNumber,
  getExistingCertificateNumbers,
} from "./queries";
export type { CreateCertificateOptions } from "./mutations";
export { createCertificate, updateCertificate, deleteCertificate } from "./mutations";
export {
  allocateSequenceBatch,
  generatePublicId,
  generateCertificateNumber,
  getCurrentUserTenantRoleForCertificate,
} from "./service";
