import { useState, useCallback } from "react";
import { UserProfile, UpdateProfileInput } from "@/features/profile/types";
import { supabaseClient } from "@/lib/supabase/client";
import { authFetch } from "@/lib/api/auth-fetch";

interface UseProfileState {
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  updating: boolean;
  checkingUsername: boolean;
}

interface UseProfileActions {
  fetchProfile: () => Promise<void>;
  updateProfile: (updates: UpdateProfileInput) => Promise<boolean>;
  checkUsernameAvailability: (username: string) => Promise<boolean>;
  clearError: () => void;
}

// Simple in-memory cache so profile tetap tersedia lintas remount
// tanpa perlu refetch kecuali benar-benar diperlukan.
let cachedProfile: UserProfile | null = null;

// After a failed request, do not ask again for a while. Without this, components that fetch "when
// there is no profile yet" re-fire the request on every state change and hammer the API in a loop.
const RETRY_COOLDOWN_MS = 30_000;
let lastFailureAt = 0;

export function useProfile(): UseProfileState & UseProfileActions {
  const [state, setState] = useState<UseProfileState>({
    profile: cachedProfile,
    loading: false,
    error: null,
    updating: false,
    checkingUsername: false,
  });

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  const fetchProfile = useCallback(async () => {
    // Jika sudah ada profile di cache dan state, tidak perlu refetch
    if (cachedProfile) {
      setState((prev) => ({ ...prev, profile: cachedProfile }));
      return;
    }
    if (Date.now() - lastFailureAt < RETRY_COOLDOWN_MS) return;

    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const {
        data: { user },
      } = await supabaseClient.auth.getUser();
      if (!user?.email) {
        throw new Error("Not logged in");
      }

      // The server resolves the profile from the bearer token, not from a client-supplied email.
      const response = await authFetch("/api/profile", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to fetch profile");
      }

      cachedProfile = data.data;

      setState((prev) => ({
        ...prev,
        profile: data.data,
        loading: false,
        error: null,
      }));
    } catch (err) {
      cachedProfile = null;
      lastFailureAt = Date.now();

      setState((prev) => ({
        ...prev,
        profile: null,
        loading: false,
        error: err instanceof Error ? err.message : "Failed to fetch profile",
      }));
    }
  }, []);

  const updateProfile = useCallback(async (updates: UpdateProfileInput): Promise<boolean> => {
    setState((prev) => ({ ...prev, updating: true, error: null }));

    try {
      const {
        data: { user },
      } = await supabaseClient.auth.getUser();
      if (!user?.email) {
        throw new Error("Not logged in");
      }

      const response = await authFetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to update profile");
      }

      setState((prev) => ({
        ...prev,
        profile: data.data,
        updating: false,
        error: null,
      }));

      return true;
    } catch (err) {
      setState((prev) => ({
        ...prev,
        updating: false,
        error: err instanceof Error ? err.message : "Failed to update profile",
      }));
      return false;
    }
  }, []);

  const checkUsernameAvailability = useCallback(async (username: string): Promise<boolean> => {
    if (!username || username.trim().length < 3) {
      return false;
    }

    setState((prev) => ({ ...prev, checkingUsername: true }));

    try {
      // Bearer token lets the server exclude the caller's own username.
      const response = await authFetch(
        `/api/profile/username-check?username=${encodeURIComponent(username)}`,
        { method: "GET", headers: { "Content-Type": "application/json" } },
      );

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      return data.available === true;
    } catch {
      return false;
    } finally {
      setState((prev) => ({ ...prev, checkingUsername: false }));
    }
  }, []);

  return {
    ...state,
    fetchProfile,
    updateProfile,
    checkUsernameAvailability,
    clearError,
  };
}
