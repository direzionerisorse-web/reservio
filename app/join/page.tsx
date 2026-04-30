// app/join/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogIn,
} from "lucide-react";

type JoinState = "checking" | "needs_login" | "accepted" | "error";

type AcceptResponse = {
  ok?: boolean;
  needsLogin?: boolean;
  error?: string;
  dashboard_url?: string;
  role?: string;
  restaurant_id?: string;
};

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function readTokenFromUrl() {
  if (typeof window === "undefined") return "";

  const url = new URL(window.location.href);
  return String(url.searchParams.get("token") || "").trim();
}

function roleLabel(role: string | undefined) {
  switch (role) {
    case "owner":
      return "Proprietario";
    case "admin":
      return "Amministratore";
    case "manager":
      return "Responsabile";
    case "staff":
      return "Staff";
    default:
      return "Membro";
  }
}

export default function JoinPage() {
  const [state, setState] = useState<JoinState>("checking");
  const [message, setMessage] = useState("Controllo invito in corso.");
  const [dashboardUrl, setDashboardUrl] = useState("/admin/admin-dashboard");
  const [role, setRole] = useState("");

  const token = useMemo(() => readTokenFromUrl(), []);

  const loginUrl = useMemo(() => {
    const redirect = token ? `/join?token=${encodeURIComponent(token)}` : "/join";
    return `/login?redirect=${encodeURIComponent(redirect)}`;
  }, [token]);

  const acceptInvite = useCallback(async () => {
    if (!token || token.length < 16) {
      setState("error");
      setMessage("Il link di invito non è valido.");
      return;
    }

    try {
      setState("checking");
      setMessage("Controllo invito in corso.");

      const res = await fetch("/api/join/accept", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ token }),
      });

      const data = (await res.json().catch(() => null)) as AcceptResponse | null;

      if (res.status === 401 || data?.needsLogin) {
        setState("needs_login");
        setMessage(
          data?.error || "Accedi con la tua email per accettare l’invito.",
        );
        return;
      }

      if (!res.ok || !data?.ok) {
        setState("error");
        setMessage(data?.error || "Non riesco ad accettare questo invito.");
        return;
      }

      setDashboardUrl(data.dashboard_url || "/admin/admin-dashboard");
      setRole(data.role || "");
      setState("accepted");
      setMessage("Invito accettato. Ora puoi entrare nel ristorante.");
    } catch (err: any) {
      console.error(err);
      setState("error");
      setMessage(err?.message || "Non riesco ad accettare questo invito.");
    }
  }, [token]);

  useEffect(() => {
    void acceptInvite();
  }, [acceptInvite]);

  const icon = useMemo(() => {
    if (state === "checking") {
      return (
        <div className="grid h-14 w-14 place-items-center rounded-2xl border border-cyan-200/18 bg-cyan-300/[0.08] text-cyan-100">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      );
    }

    if (state === "accepted") {
      return (
        <div className="grid h-14 w-14 place-items-center rounded-2xl border border-emerald-200/22 bg-emerald-300/[0.10] text-emerald-100">
          <CheckCircle2 className="h-6 w-6" />
        </div>
      );
    }

    if (state === "needs_login") {
      return (
        <div className="grid h-14 w-14 place-items-center rounded-2xl border border-amber-200/22 bg-amber-300/[0.10] text-amber-100">
          <LogIn className="h-6 w-6" />
        </div>
      );
    }

    return (
      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-red-200/22 bg-red-300/[0.10] text-red-100">
        <AlertTriangle className="h-6 w-6" />
      </div>
    );
  }, [state]);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_20%_0%,rgba(245,158,11,0.12),transparent_32%),radial-gradient(circle_at_80%_10%,rgba(45,212,191,0.12),transparent_34%),linear-gradient(180deg,#05080d_0%,#081018_48%,#05080d_100%)] px-4 py-10 text-white">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-2xl items-center justify-center">
        <div className="w-full overflow-hidden rounded-[2rem] border border-white/10 bg-[#081019]/88 p-6 shadow-[0_28px_90px_rgba(0,0,0,0.46)] backdrop-blur-xl sm:p-8">
          <div className="flex items-start gap-4">
            {icon}

            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-white/72">
                <span className="relative h-6 w-6 overflow-hidden rounded-full border border-white/15 bg-white">
                  <Image
                    src="/brand/wepax-director-ai-new-logo.png"
                    alt="WEPAX"
                    fill
                    sizes="24px"
                    className="object-cover"
                    priority
                  />
                </span>
                WEPAX
              </div>

              <h1 className="mt-5 text-[2rem] font-semibold leading-tight tracking-tight text-white sm:text-[2.35rem]">
                {state === "accepted"
                  ? "Benvenuto nel team"
                  : state === "needs_login"
                    ? "Accedi per entrare"
                    : state === "error"
                      ? "Invito non disponibile"
                      : "Controllo invito"}
              </h1>

              <p className="mt-3 text-[15px] leading-7 text-white/68">
                {message}
              </p>
            </div>
          </div>

          {state === "accepted" && role ? (
            <div className="mt-7 rounded-[1.2rem] border border-emerald-200/14 bg-emerald-300/[0.07] px-4 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-100/70">
                Ruolo
              </div>
              <div className="mt-1 text-lg font-semibold text-white">
                {roleLabel(role)}
              </div>
            </div>
          ) : null}

          {state === "needs_login" ? (
            <div className="mt-7 rounded-[1.2rem] border border-amber-200/14 bg-amber-300/[0.07] px-4 py-4 text-sm leading-7 text-white/68">
              Accedi con la stessa email che ha ricevuto l’invito. Dopo
              l’accesso, riapri questo link oppure torna qui dalla stessa
              schermata.
            </div>
          ) : null}

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {state === "accepted" ? (
              <Link
                href={dashboardUrl}
                className="inline-flex h-12 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-[#081019] transition hover:brightness-105 sm:col-span-2"
              >
                Entra in WePAX
              </Link>
            ) : null}

            {state === "needs_login" ? (
              <>
                <Link
                  href={loginUrl}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-[#081019] transition hover:brightness-105"
                >
                  Accedi
                </Link>

                <button
                  type="button"
                  onClick={() => void acceptInvite()}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] px-5 text-sm font-semibold text-white/82 transition hover:bg-white/[0.08]"
                >
                  Ho già fatto accesso
                </button>
              </>
            ) : null}

            {state === "error" ? (
              <>
                <button
                  type="button"
                  onClick={() => void acceptInvite()}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-[#081019] transition hover:brightness-105"
                >
                  Riprova
                </button>

                <Link
                  href="/login"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] px-5 text-sm font-semibold text-white/82 transition hover:bg-white/[0.08]"
                >
                  Vai al login
                </Link>
              </>
            ) : null}

            {state === "checking" ? (
              <div className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-5 text-sm font-semibold text-white/62 sm:col-span-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Un attimo
              </div>
            ) : null}
          </div>

          <div
            className={cn(
              "mt-8 rounded-[1.1rem] border border-white/10 bg-white/[0.035] px-4 py-3 text-xs leading-6 text-white/46",
              state === "accepted" && "hidden",
            )}
          >
            Il link è personale. Se non riesci ad accedere, chiedi al ristorante
            di inviarti un nuovo invito.
          </div>
        </div>
      </section>
    </main>
  );
}