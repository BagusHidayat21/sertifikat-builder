"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { supabaseClient } from "@/lib/supabase/client";
import { authFetch } from "@/lib/api/auth-fetch";
import { useAuth } from "@/contexts/AuthContext";

function InviteContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = params?.token as string | undefined;

  const { setOpenLogin, isAuthenticated } = useAuth();

  const [status, setStatus] = useState<string>("Memproses undangan...");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const processInvite = async () => {
      if (!token) {
        setError("Token undangan tidak ditemukan.");
        return;
      }

      try {
        setStatus("Memeriksa undangan...");

        const {
          data: { session },
        } = await supabaseClient.auth.getSession();

        if (!session?.user) {
          // User is not logged in: force them to login/register via global login modal.
          // After a successful login `isAuthenticated` flips and this effect runs again.
          setStatus("Silakan login untuk menerima undangan tenant ini...");
          setOpenLogin(true);
          return;
        }

        // Already logged in: the server validates the invite (status, expiry) and joins us as staff/manager.
        setStatus("Menambahkan Anda ke tenant...");

        const res = await authFetch("/api/tenants/invites/accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });

        if (res.status === 404 || res.status === 410) {
          setError("Undangan tidak ditemukan atau sudah tidak berlaku.");
          return;
        }
        if (!res.ok) {
          throw new Error(`Accept invite failed: HTTP ${res.status}`);
        }
        const { tenant_id: tenantId } = (await res.json()) as { tenant_id: string };

        // Mark tenant as selected so rest of app uses it
        if (typeof window !== "undefined") {
          window.localStorage.setItem("ecert-selected-tenant-id", tenantId);
        }

        if (!cancelled) {
          setStatus("Berhasil bergabung. Mengalihkan ke halaman tenant...");
          router.replace(`/tenants/${tenantId}`);
        }
      } catch (err) {
        console.error("Error processing tenant invite:", err);
        if (!cancelled) {
          setError(
            "Terjadi kesalahan saat memproses undangan. Silakan coba lagi atau hubungi admin.",
          );
        }
      }
    };

    void processInvite();

    return () => {
      cancelled = true;
    };
  }, [token, router, searchParams, isAuthenticated, setOpenLogin]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg rounded-2xl p-8 max-w-sm w-full text-center space-y-3">
          <h1 className="text-lg font-semibold text-red-600 dark:text-red-400">
            Undangan tidak valid
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg rounded-2xl p-8 max-w-sm w-full text-center space-y-3">
        <div className="flex justify-center">
          <div className="w-10 h-10 border-4 border-blue-200 dark:border-blue-900 border-t-blue-500 dark:border-t-blue-400 rounded-full animate-spin"></div>
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
            Memproses undangan tenant...
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{status}</p>
        </div>
      </div>
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg rounded-2xl p-8 max-w-sm w-full text-center space-y-3">
            <div className="flex justify-center">
              <div className="w-10 h-10 border-4 border-blue-200 dark:border-blue-900 border-t-blue-500 dark:border-t-blue-400 rounded-full animate-spin"></div>
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Loading...</h1>
            </div>
          </div>
        </div>
      }
    >
      <InviteContent />
    </Suspense>
  );
}
