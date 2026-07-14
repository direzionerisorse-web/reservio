import type { ReactNode } from "react";
import Link from "next/link";
import { ClipboardList, Store } from "lucide-react";

export default function ReordersLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <nav className="border-b border-white/10 bg-slate-950/95 px-4 py-3 text-white backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2">
          <span className="mr-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
            Riordino
          </span>
          <Link
            href="/admin/reorders"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-slate-100 transition hover:border-white/20 hover:bg-white/10"
          >
            <ClipboardList size={16} />
            Centro riordini
          </Link>
          <Link
            href="/admin/reorders/metro"
            className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/15 px-3 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/25"
          >
            <Store size={16} />
            Fornitori · METRO
          </Link>
        </div>
      </nav>
      {children}
    </>
  );
}
