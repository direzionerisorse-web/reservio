import type { ReactNode } from "react";
import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";

export default function ReordersLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="fixed bottom-5 right-5 z-40 print:hidden">
        <Link
          href="/admin/reorders/metro"
          className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-xl transition hover:bg-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-300"
        >
          <FileSpreadsheet size={18} />
          Fogli METRO
        </Link>
      </div>
      {children}
    </>
  );
}
