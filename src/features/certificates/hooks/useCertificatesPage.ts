import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/contexts/language";
import { useCertificates } from "@/features/certificates/hooks/useCertificates";
import { useEditCertificate } from "@/features/certificates/hooks/useEditCertificate";
import { toast } from "sonner";
import { confirmToast } from "@/components/shared/ConfirmToast";
import { Tenant, getTenantsForCurrentUser, getCurrentUserTenantRole } from "@/features/tenants";
import { Certificate } from "@/features/certificates";
import { supabaseClient } from "@/lib/supabase/client";
import { Template, getTemplate } from "@/features/templates";
import { formatReadableDate } from "@/lib/utils/certificate-formatters";

// Pre-existing extracted hooks (shared with hero-section.tsx)
import { useCertificateExport } from "./useCertificateExport";
import { useCertificateEmail } from "./useCertificateEmail";

// New page-specific extracted hooks
import { useCertificateState } from "./useCertificateState";
import { useCertificateGenerate } from "./useCertificateGenerate";

export { formatReadableDate };

export function useCertificatesPage() {
  const { t, language } = useLanguage();
  const params = useSearchParams();
  const certQuery = (params?.get("cert") || "").toLowerCase();

  // ─── Tenant state ───────────────────────────────────────────────────────────
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>("");
  const [loadingTenants, setLoadingTenants] = useState<boolean>(true);
  const [tenantRole, setTenantRole] = useState<"owner" | "manager" | "staff" | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoadingTenants(true);
        const data = await getTenantsForCurrentUser();
        setTenants(data);
        let initialId = "";
        try {
          const stored = window.localStorage.getItem("ecert-selected-tenant-id") || "";
          if (stored && data.some((t) => t.id === stored)) initialId = stored;
        } catch {
          /* ignore */
        }
        if (!initialId && data.length === 1) initialId = data[0].id;
        setSelectedTenantId(initialId);
      } finally {
        setLoadingTenants(false);
      }
    };
    void load();
  }, []);

  useEffect(() => {
    const load = async () => {
      if (!selectedTenantId) {
        setTenantRole(null);
        return;
      }
      try {
        const role = await getCurrentUserTenantRole(selectedTenantId);
        setTenantRole(role);
      } catch {
        setTenantRole(null);
      }
    };
    void load();
  }, [selectedTenantId]);

  // ─── Certificates hook ───────────────────────────────────────────────────────
  const { certificates, loading, error, update, delete: deleteCert, refresh } = useCertificates();

  // ─── Helper functions ────────────────────────────────────────────────────────
  const formatDateShort = useCallback(
    (input?: string | null) => {
      if (!input) return "—";
      const d = new Date(input);
      if (isNaN(d.getTime())) return "—";
      const month = d.toLocaleString(language === "id" ? "id-ID" : "en-US", { month: "short" });
      return `${d.getDate()} ${month} ${d.getFullYear()}`;
    },
    [language],
  );

  const isCertificateExpired = useCallback((certificate: Certificate): boolean => {
    if (!certificate.expired_date) return false;
    try {
      const exp = new Date(certificate.expired_date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      exp.setHours(0, 0, 0, 0);
      return exp < today;
    } catch {
      return false;
    }
  }, []);

  const getExpiredOverlayUrl = useCallback(() => {
    try {
      const { data } = supabaseClient.storage.from("templates").getPublicUrl("expired.png");
      return data?.publicUrl || null;
    } catch {
      return null;
    }
  }, []);

  // ─── Extracted hooks ─────────────────────────────────────────────────────────
  const stateOps = useCertificateState({ certificates, selectedTenantId, certQuery });
  const exportBase = useCertificateExport({ t });
  const emailOps = useCertificateEmail({ t });
  const generateOps = useCertificateGenerate({ selectedTenantId, refresh, t });

  // Page-level loading state wrappers for export (the base hook is stateless)
  const [exportingPDF, setExportingPDF] = useState<string | null>(null);
  const [exportingPNG, setExportingPNG] = useState<string | null>(null);
  const [generatingLink, setGeneratingLink] = useState<string | null>(null);

  const exportToPDF = useCallback(
    async (certificate: Certificate) => {
      if (isCertificateExpired(certificate)) {
        toast.error(
          language === "id"
            ? "Sertifikat kadaluarsa tidak dapat diexport"
            : "Expired certificates cannot be exported",
          { duration: 2000 },
        );
        return;
      }
      setExportingPDF(certificate.id);
      try {
        await exportBase.exportToPDF(certificate);
      } finally {
        setExportingPDF(null);
      }
    },
    [exportBase, isCertificateExpired, language],
  );

  const exportToPNG = useCallback(
    async (certificate: Certificate) => {
      if (isCertificateExpired(certificate)) {
        toast.error(
          language === "id"
            ? "Sertifikat kadaluarsa tidak dapat diunduh PNG-nya"
            : "Expired certificates cannot be downloaded as PNG",
          { duration: 2000 },
        );
        return;
      }
      setExportingPNG(certificate.id);
      try {
        await exportBase.exportToPNG(certificate);
      } finally {
        setExportingPNG(null);
      }
    },
    [exportBase, isCertificateExpired, language],
  );

  const generateCertificateLink = useCallback(
    async (certificate: Certificate) => {
      setGeneratingLink(certificate.id);
      try {
        await exportBase.generateCertificateLink(certificate);
      } finally {
        setGeneratingLink(null);
      }
    },
    [exportBase],
  );

  // Alias sendPreviewSrc (singular, from useCertificateEmail) to sendPreviewSrcs {cert, score}
  const sendPreviewSrcs = { cert: emailOps.sendPreviewSrc, score: null };

  // ─── Edit certificate ─────────────────────────────────────────────────────────
  const edit = useEditCertificate({ update, t });

  // ─── Delete certificate ───────────────────────────────────────────────────────
  const [deletingCertificateId, setDeletingCertificateId] = useState<string | null>(null);
  const canDelete = tenantRole === "owner" || tenantRole === "manager";

  async function requestDelete(id: string) {
    if (!canDelete) {
      toast.error(t("certificates.deleteNoPermission"), { duration: 2000 });
      return;
    }
    const certificate = certificates.find((c) => c.id === id);
    const certificateName = certificate?.name || "this certificate";
    const deleteMessage = t("certificates.deleteConfirm")
      .replace("{name}", certificateName)
      .replace("{number}", certificate?.certificate_no || "");
    const confirmed = await confirmToast(deleteMessage, {
      confirmText: t("common.delete"),
      tone: "destructive",
    });
    if (confirmed) {
      try {
        setDeletingCertificateId(id);
        await deleteCert(id);
        toast.success(t("certificates.deleteSuccess").replace("{name}", certificateName), {
          duration: 2000,
        });
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : t("certificates.deleteFailed"), {
          duration: 2000,
        });
      } finally {
        setDeletingCertificateId(null);
      }
    }
  }

  // ─── Member detail ────────────────────────────────────────────────────────────
  const [detailMember, setDetailMember] = useState<{
    name?: string;
    email?: string;
    phone?: string;
    organization?: string;
    job?: string;
    date_of_birth?: string | null;
    city?: string;
    address?: string;
    notes?: string;
    created_at?: string;
    updated_at?: string;
  } | null>(null);
  const [loadingMemberDetail, setLoadingMemberDetail] = useState(false);

  // ─── Preview modal ────────────────────────────────────────────────────────────
  const [previewCertificate, setPreviewCertificate] = useState<Certificate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);
  const [memberDetailOpen, setMemberDetailOpen] = useState<boolean>(false);

  // Whether the template has a back side decides if the preview expects one. The template is
  // loaded whenever a certificate is opened, so the viewer never depends on a separate click path.
  const previewTemplateId = previewCertificate?.template_id ?? null;
  useEffect(() => {
    if (!previewTemplateId) return;
    let cancelled = false;
    getTemplate(previewTemplateId)
      .then((template) => {
        if (!cancelled) setPreviewTemplate(template);
      })
      .catch(() => {
        if (!cancelled) setPreviewTemplate(null);
      });
    return () => {
      cancelled = true;
    };
  }, [previewTemplateId]);

  return {
    // Tenant
    tenants,
    selectedTenantId,
    setSelectedTenantId,
    loadingTenants,
    tenantRole,
    // Certificates data
    certificates,
    loading,
    error,
    refresh,
    // Helper functions
    formatDateShort,
    isCertificateExpired,
    getExpiredOverlayUrl,
    language,
    t,
    // State (search, filter, pagination)
    ...stateOps,
    // Export & link
    exportingPDF,
    exportingPNG,
    generatingLink,
    exportToPDF,
    exportToPNG,
    generateCertificateLink,
    // Email
    ...emailOps,
    setSendModalOpen: emailOps.closeSendModal,
    setSendFormErrors: undefined as unknown as React.Dispatch<
      React.SetStateAction<{ email?: string; subject?: string; message?: string }>
    >,
    sendPreviewSrcs,
    // Generate
    ...generateOps,
    // Edit
    edit,
    openEdit: edit.openEdit,
    // Delete
    deletingCertificateId,
    canDelete,
    requestDelete,
    // Preview
    previewCertificate,
    setPreviewCertificate,
    previewTemplate,
    memberDetailOpen,
    setMemberDetailOpen,
    detailMember,
    setDetailMember,
    loadingMemberDetail,
    setLoadingMemberDetail,
    // Params
    certQuery,
  };
}
