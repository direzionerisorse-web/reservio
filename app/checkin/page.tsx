"use client";

import QRScanner from "@/components/QRScanner";

export default function CheckInPage() {
  return (
    <main className="min-h-screen bg-[#020617] text-white p-6">
      <h1 className="text-3xl font-bold mb-6">Scanner Check-in</h1>
      <QRScanner />
    </main>
  );
}
