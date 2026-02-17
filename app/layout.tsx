// app/layout.tsx
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./globals.css";

import AdminAssistantMount from "@/components/AdminAssistantMount";
import { RestaurantProvider } from "@/lib/context/RestaurantContext";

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
        {/* ✅ WRAPPA TUTTO CON RESTAURANT PROVIDER */}
        <RestaurantProvider>{children}</RestaurantProvider>

        {/* L'assistente appare SOLO nelle schermate admin */}
        <AdminAssistantMount />
      </body>
    </html>
  );
}
