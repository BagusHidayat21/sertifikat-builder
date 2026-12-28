/** @type {import('next').NextConfig} */

// Host of the (self-hosted) Supabase instance, so next/image may optimize its public storage URLs.
const supabaseHostname = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
      : null;
  } catch {
    return null;
  }
})();

const nextConfig = {
  compiler: {
    // Strip console.log/warn/info/debug at build time in production & staging builds;
    // keep console.error on the server for PM2 logs (browser console.error is silenced by SilenceConsole).
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },
  // Type errors fail the build (no ignoreBuildErrors). `pnpm typecheck` gives faster feedback.
  // Route strings in <Link href> and router.push are checked at compile time.
  typedRoutes: true,
  poweredByHeader: false,
  // Self-contained server bundle for the runtime Docker image (see Dockerfile).
  output: "standalone",
  experimental: {
    // Two root layouts ((site) and (legacy)) need app/global-not-found.tsx for unknown URLs.
    globalNotFound: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.in",
        pathname: "/storage/v1/object/public/**",
      },
      ...(supabaseHostname
        ? [
            {
              protocol: "https",
              hostname: supabaseHostname,
              pathname: "/storage/v1/object/public/**",
            },
          ]
        : []),
      // Local services are only reachable from the image optimizer in development.
      ...(process.env.NODE_ENV !== "production"
        ? [
            {
              protocol: "http",
              hostname: "localhost",
              port: "*",
              pathname: "/**",
            },
          ]
        : []),
    ],
    // AVIF is disabled: it widens the image-decoder attack surface (see docs/SECURITY.md).
    formats: ["image/webp"],
    unoptimized: process.env.NODE_ENV === "development",
  },
  async headers() {
    const connectSrc =
      process.env.NODE_ENV !== "production"
        ? "connect-src 'self' https: wss: http://localhost:* http://127.0.0.1:*"
        : "connect-src 'self' https: wss:";
    const globalCsp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https:",
      connectSrc,
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "object-src 'none'",
    ].join("; ");

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Content-Security-Policy", value: globalCsp },
        ],
      },
      {
        // The service worker must never be cached by the browser, or updates would not roll out.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  // Old addresses that still appear in bookmarks, emails and printed QR codes.
  async redirects() {
    return [
      { source: "/members", destination: "/dashboard", permanent: true },
      // The categories page was a placeholder; certificates are found through search.
      { source: "/categories", destination: "/search", permanent: true },
      // Old certificate detail & Indonesian verification paths -> English /verify.
      {
        source: "/certificate/:certificate_no",
        destination: "/verify/:certificate_no",
        permanent: true,
      },
      { source: "/cek/:path*", destination: "/verify/:path*", permanent: true },
      // Indonesian auth & account routes -> English canonical routes.
      { source: "/masuk", destination: "/login", permanent: true },
      { source: "/daftar", destination: "/register", permanent: true },
      { source: "/lupa-sandi", destination: "/forgot-password", permanent: true },
      { source: "/atur-ulang-sandi", destination: "/reset-password", permanent: true },
      { source: "/akun", destination: "/account", permanent: true },
      { source: "/dashboard/baru", destination: "/dashboard/new", permanent: true },
      // Indonesian org sub-routes -> English canonical routes.
      { source: "/org/:org/akun", destination: "/org/:org/account", permanent: true },
      { source: "/org/:org/penerbitan/baru", destination: "/org/:org/issuance/new", permanent: true },
      { source: "/org/:org/penerbitan", destination: "/org/:org/issuance", permanent: true },
      { source: "/org/:org/penerima", destination: "/org/:org/recipients", permanent: true },
      { source: "/org/:org/pengaturan", destination: "/org/:org/settings", permanent: true },
      { source: "/org/:org/sertifikat", destination: "/org/:org/certificates", permanent: true },
      { source: "/org/:org/template/baru", destination: "/org/:org/templates/new", permanent: true },
      { source: "/org/:org/template/:id", destination: "/org/:org/templates/:id", permanent: true },
      { source: "/org/:org/template", destination: "/org/:org/templates", permanent: true },
      { source: "/org/:org/tim", destination: "/org/:org/team", permanent: true },
      // Legacy dashboard addresses now redirect to the redesigned dashboard.
      { source: "/profile", destination: "/account", permanent: true },
      { source: "/certificates", destination: "/dashboard", permanent: true },
      { source: "/data", destination: "/dashboard", permanent: true },
      { source: "/templates", destination: "/dashboard", permanent: true },
      { source: "/templates/configure", destination: "/dashboard", permanent: true },
      { source: "/tenants", destination: "/dashboard", permanent: true },
      { source: "/tenants/:tenantId", destination: "/dashboard", permanent: true },
    ];
  },
};

module.exports = nextConfig;
