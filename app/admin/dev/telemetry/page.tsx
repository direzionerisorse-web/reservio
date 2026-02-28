// app/admin/dev/telemetry/page.tsx
import { notFound } from "next/navigation";
import TelemetryClient from "./TelemetryClient";

export const dynamic = "force-dynamic";

export default function DevTelemetryPage() {
  // Dev-only: in produzione deve sparire
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="min-h-[calc(100vh-80px)] p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-extrabold text-white">
              Telemetria Idempotenza (DEV)
            </h1>
            <p className="text-sm text-white/60">
              Legge i contatori in memoria (
              <code className="text-white/80">globalThis.__WEPAX_IDEMPO__</code>)
              tramite endpoint dev-only. In produzione non esiste.
            </p>
          </div>
        </div>

        <TelemetryClient />
      </div>
    </div>
  );
}