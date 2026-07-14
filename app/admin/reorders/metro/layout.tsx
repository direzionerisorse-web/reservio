import type { ReactNode } from "react";

export default function MetroReordersLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{`
        @media print {
          html,
          body,
          body > div,
          div:has(> #admin-content),
          #admin-content,
          #admin-content > * {
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
          }

          div:has(> #admin-content) {
            display: block !important;
            width: 100% !important;
          }

          #admin-content {
            display: block !important;
            position: static !important;
          }
        }
      `}</style>
      {children}
    </>
  );
}
