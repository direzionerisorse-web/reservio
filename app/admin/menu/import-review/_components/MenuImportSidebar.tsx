"use client";

import { Plus } from "lucide-react";

type MenuImportSidebarSection = {
  id: string;
  title: string;
  count: number;
};

type MenuImportSidebarProps = {
  sections: MenuImportSidebarSection[];
  onAddSection: () => void;
};

export function MenuImportSidebar({ sections, onAddSection }: MenuImportSidebarProps) {
  return (
    <aside className="min-w-0 rounded-2xl border border-stone-800 bg-[#171714] p-4 xl:sticky xl:top-4 xl:h-fit">
      <div className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
        Sezioni
      </div>
      <div className="mt-3 space-y-2">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() =>
              document.getElementById(`menu-section-${section.id}`)?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              })
            }
            className="flex w-full items-center justify-between gap-3 rounded-xl bg-[#242421] px-3 py-2.5 text-left text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
          >
            <span className="truncate">{section.title}</span>
            <span className="rounded-full bg-stone-800 px-2 py-0.5 text-xs text-stone-300">
              {section.count}
            </span>
          </button>
        ))}

        <button
          type="button"
          onClick={onAddSection}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-100 px-3 py-3 text-sm font-semibold text-stone-950 transition hover:bg-white"
        >
          <Plus className="h-4 w-4" />
          Aggiungi sezione
        </button>
      </div>
    </aside>
  );
}
