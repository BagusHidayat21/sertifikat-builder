"use client";

/**
 * Last-resort boundary: replaces the root layout when it fails, so no providers, fonts, translations
 * or global CSS are available here. Keep it self-contained and bilingual.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#f9fafb",
          color: "#111827",
        }}
      >
        <title>Certify</title>
        <div style={{ textAlign: "center", padding: 16, maxWidth: 420 }}>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>
            Terjadi kesalahan / Something went wrong
          </h1>
          <p style={{ color: "#4b5563", marginBottom: 24 }}>
            Silakan coba lagi. / Please try again.
          </p>
          <button
            onClick={() => retry()}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              border: "none",
              background: "#3b82f6",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Coba lagi / Try again
          </button>
        </div>
      </body>
    </html>
  );
}
