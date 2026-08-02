import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import { Cormorant_Garamond, Manrope } from "next/font/google";

import "./globals.css";

import AppShell from "@/components/AppShell";

const noraUiSans = Manrope({
  subsets: ["latin"],
  variable: "--font-nora-ui-sans",
  display: "swap",
});

const noraUiSerif = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-nora-ui-serif",
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "WePAX",
  description: "Sistema operativo del ristorante",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "WePAX",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/brand/wepax-mark-mobile.png",
    apple: "/brand/wepax-mark-mobile.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#155E63",
};

const analyticsEnabled = process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "true";

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="it">
      <body
        className={`${noraUiSans.variable} ${noraUiSerif.variable} bg-dark text-white`}
      >
        <AppShell>{children}</AppShell>
        {analyticsEnabled ? <Analytics /> : null}
      </body>
    </html>
  );
}
