import type { Metadata } from "next";

/**
 * Everything behind sign-in: /dashboard, /akun and the organizations under /org/[org]. Each page
 * checks the session itself through src/lib/auth/session.ts; this layout only keeps the pages out
 * of search engines. Frames: AccountFrame (outside an organization) and AppShell (inside one).
 */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
