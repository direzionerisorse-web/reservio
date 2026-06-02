"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const mobileNavItems = [
  { label: "Nora", href: "/admin/mobile/nora", short: "N" },
  { label: "Oggi", href: "/admin/mobile/today", short: "Og" },
  { label: "Tavoli", href: "/admin/mobile/tables", short: "Ta" },
  { label: "Sala", href: "/admin/mobile/live", short: "Sa" },
  { label: "Eventi", href: "/admin/mobile/events", short: "Ev" },
  { label: "Clienti", href: "/admin/mobile/customers", short: "Cl" },
  { label: "HACCP", href: "/admin/mobile/haccp", short: "H" },
  { label: "Servizio", href: "/admin/mobile/service", short: "Se" },
  { label: "Richiami", href: "/admin/mobile/phone-calls", short: "Ri" },
];

function isActive(pathname: string, href: string) {
  if (href === "/admin/mobile/nora") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileQuickNav({ tone = "light" }: { tone?: "light" | "dark" }) {
  const pathname = usePathname() || "";
  const dark = tone === "dark";

  return (
    <nav
      aria-label="Navigazione mobile WePAX"
      className={
        dark
          ? "border-b border-white/10 bg-[#071012] px-3 py-2"
          : "border-b border-[#E7ECE9] bg-white px-3 py-2"
      }
    >
      <div className="flex gap-2 overflow-x-auto pb-1">
        <Link
          href="/admin/mobile"
          aria-current={pathname === "/admin/mobile" ? "page" : undefined}
          className={[
            "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-black",
            pathname === "/admin/mobile"
              ? "bg-[#155E63] text-white"
              : dark
                ? "bg-white/[0.08] text-white/78 active:bg-white/[0.14]"
                : "bg-[#F3F6F5] text-[#52615B] active:bg-[#E8EFEC]",
          ].join(" ")}
        >
          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-current/10 text-[0.68rem]">
            W
          </span>
          Hub
        </Link>

        {mobileNavItems.map((item) => {
          const active = isActive(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={[
                "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-black",
                active
                  ? "bg-[#155E63] text-white"
                  : dark
                    ? "bg-white/[0.08] text-white/78 active:bg-white/[0.14]"
                    : "bg-[#F3F6F5] text-[#52615B] active:bg-[#E8EFEC]",
              ].join(" ")}
            >
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-current/10 text-[0.68rem]">
                {item.short}
              </span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
