import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/noto-sans-kr";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { ServiceWorkerRegistration } from "@/components/pwa/offline";
import { ne } from "@/i18n";
import { PREFERENCES_BOOT_SCRIPT } from "@/lib/preferences";

export const metadata: Metadata = {
  title: { default: ne.app.name, template: ne.app.titleTemplate },
  description: ne.app.description,
  applicationName: ne.app.name,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#14120f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The boot script sets data-theme / data-motion before hydration, hence suppressHydrationWarning.
    <html lang="ne" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
