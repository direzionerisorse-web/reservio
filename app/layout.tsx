// app/layout.tsx
import type { Metadata } from "next";
import "./globals.css";

import AdminAssistantMount from "@/components/AdminAssistantMount";

export const metadata: Metadata = {
  title: "Reservio Restaurant",
  description: "Restaurant reservation and loyalty program",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="it">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body className="bg-dark text-white">
        {children}

        {/* L’assistente appare SOLO nelle schermate admin */}
        <AdminAssistantMount />
      </body>
    </html>
  );
}
