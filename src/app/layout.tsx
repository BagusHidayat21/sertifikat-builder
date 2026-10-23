import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/contexts/language";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ModalProvider } from "@/contexts/ModalContext";
import { LoginModal } from "@/features/auth/components/LoginModal";
import { ThemeScript } from "@/components/layout/ThemeScript";
import { ErrorBoundaryWrapper } from "@/components/shared/ErrorBoundaryWrapper";
import { ServiceWorkerRegister } from "@/components/shared/ServiceWorkerRegister";
import { Toaster } from "sonner";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "optional", // 🚀 PERFORMANCE: Faster initial render, fallback if font not ready
  preload: true, // Preload critical fonts
  adjustFontFallback: true, // Better font fallback
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"], // Better fallback chain
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap", // ✅ FIXED: Use swap to ensure Poppins loads and displays
  preload: true, // ✅ FIXED: Preload Poppins as it's the primary font
  adjustFontFallback: true, // Better font fallback
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"], // Better fallback chain
});

export const metadata: Metadata = {
  title: {
    template: "%s | Certify - Certificate Platform",
    default: "Certify - Certificate Platform",
  },
  description: "Digital certificate platform for seamless certificate management and verification",
  applicationName: "Certify",
  icons: {
    icon: "/favicon.png",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Certify",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#3b82f6", // ✅ FIXED: Moved themeColor to viewport export
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  // Simple theme detection
                  var theme = localStorage.getItem('ecert-theme') || 'light';
                  if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.add('light');
                  }
                } catch (e) {
                  document.documentElement.classList.add('light');
                }
              })();
            `,
          }}
        />
      </head>
      <body className={`${inter.variable} ${poppins.variable} font-sans antialiased`}>
        <ThemeScript />
        <ServiceWorkerRegister />
        <ErrorBoundaryWrapper>
          <ThemeProvider>
            <LanguageProvider>
              <AuthProvider>
                <ModalProvider>
                  {/* <LayoutStability /> */}
                  {/* <ScrollbarVisibility /> */}
                  {children}
                  <LoginModal />
                  <Toaster position="top-right" richColors duration={2000} />
                </ModalProvider>
              </AuthProvider>
            </LanguageProvider>
          </ThemeProvider>
        </ErrorBoundaryWrapper>
      </body>
    </html>
  );
}
