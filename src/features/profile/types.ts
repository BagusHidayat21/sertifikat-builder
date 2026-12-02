/**
 * Profile feature – domain types
 *
 * The profile is stored in `profiles` (one row per Supabase Auth account) and read/written through /api/profile.
 */

export type Gender = "male" | "female" | "other" | "prefer_not_to_say";

export interface UpdateProfileInput {
  full_name?: string;
  username?: string;
  gender?: Gender;
  avatar_url?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  username?: string | null;
  gender?: Gender | null;
  avatar_url?: string | null;
  auth_provider?: "email" | "google" | "github" | null;
  created_at?: string;
  updated_at?: string;
}
