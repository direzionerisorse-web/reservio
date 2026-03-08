import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./globals.css";

import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "WePax Restaurant",
  description: "Restaurant reservation and loyalty program",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="it">
      <body className="bg-dark text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}