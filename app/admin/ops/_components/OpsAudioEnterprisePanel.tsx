"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  Mic,
  Upload,
  RotateCcw,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  Shield,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

type Kind = "briefing" | "debrief";
type Status = "pending" | "processing" | "done" | "error";
type Lang = "auto" | "it" | "en" | "fr" | "es";

type JobRow = {
  id: string;
  kind: Kind;
  status: Status;
  lang: string | null;
  created_at: string;
  transcript: string | null;
  json_result: unknown | null;
  error_message: string | null;
  audio_object_path: string;
  target_id: string | null;
};

type AutoResolved = {
  restaurantId: string;
  shiftId: string;
  serviceDate: string; // YYYY-MM-DD
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;

function isUuid(v: unknown): boolean {
  return UUID_RE.test(String(v ?? "").trim());
}

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function isBusyStatus(s: Status) {
  return s === "pending" || s === "processing";
}

function formatHHMM(dateIso: string) {
  try {
    const d = new Date(dateIso);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  } catch {
    return "--:--";
  }
}

function prettyJson(v: unknown) {
  try {
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v ?? "");
  }
}

function safeStr(v: unknown) {
  if (v === null || v === undefined) return "";
  return String(v);
}

function pickArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function pickObj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function isTranscriptQualityError(msg: string | null | undefined) {
  const s = String(msg || "").toLowerCase();
  return (
    s.includes("too short") ||
    s.includes("too-short") ||
    s.includes("trivial") ||
    s.includes("empty transcript") ||
    s.includes("contenuto insufficiente")
  );
}

const LANG_OPTIONS: Array<{ value: Lang; label: string }> = [
  { value: "auto", label: "Auto (consigliato)" },
  { value: "it", label: "Italiano" },
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "es", label: "Español" },
];

function statusBadge(s: Status) {
  if (s === "done") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-200 px-2 py-1 text-xs">
        <CheckCircle2 className="h-3 w-3" /> pronto
      </span>
    );
  }
  if (s === "error") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 text-rose-200 px-2 py-1 text-xs">
        <AlertTriangle className="h-3 w-3" /> attenzione
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-200 px-2 py-1 text-xs">
      <Clock className="h-3 w-3" />{" "}
      {s === "pending" ? "in lavorazione" : "in elaborazione"}
    </span>
  );
}

function getRomeISODate(): string {
  // In client: usa timezone Europe/Rome e format stabile YYYY-MM-DD (en-CA)
  try {
    const s = new Date().toLocaleDateString("en-CA", {
      timeZone: "Europe/Rome",
    });
    // en-CA -> YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  } catch {}
  // fallback
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

async function rpcGetOrCreateShiftToday(restaurantId: string): Promise<string> {
  // supporta firme diverse (p_shift_name vs p_shift_label), senza spaccare nulla
  const try1 = await supabase.rpc("ops_get_or_create_shift_today", {
    p_restaurant_id: restaurantId,
    p_shift_name: "Shift di oggi",
  });
  if (!try1.error && try1.data) return String(try1.data);

  const try2 = await supabase.rpc("ops_get_or_create_shift_today", {
    p_restaurant_id: restaurantId,
    p_shift_label: "Shift di oggi",
  });
  if (!try2.error && try2.data) return String(try2.data);

  const msg =
    try1.error?.message ||
    try2.error?.message ||
    "Impossibile ottenere lo shift di oggi.";
  throw new Error(msg);
}

async function resolveRestaurantIdForOpsAudio(args: {
  propRestaurantId?: string;
  storeRestaurantId?: string | null;
}): Promise<string | null> {
  const fromProp = String(args.propRestaurantId || "").trim();
  if (isUuid(fromProp)) return fromProp;

  const fromStore = String(args.storeRestaurantId || "").trim();
  if (isUuid(fromStore)) return fromStore;

  const {
    data: { session },
    error: sessionErr,
  } = await supabase.auth.getSession();

  if (sessionErr) throw sessionErr;

  const userId = session?.user?.id;
  if (!userId) return null;

  const { data, error } = await supabase
    .from("restaurant_members")
    .select("restaurant_id")
    .eq("auth_user_id", userId)
    .limit(1)
    .maybeSingle();

  if (error) throw error;

  const restaurantId = String(data?.restaurant_id || "").trim();
  return isUuid(restaurantId) ? restaurantId : null;
}

function getPlanCards(kind: Kind, jsonResult: unknown) {
  const j = pickObj(jsonResult) || {};

  if (kind === "briefing") {
    const expectedPax =
      (j["expected_pax"] as number | null | undefined) ?? null;
    const peak = pickObj(j["peak_window"]);
    const peakStart = (peak?.["start"] as string | null | undefined) ?? null;
    const peakEnd = (peak?.["end"] as string | null | undefined) ?? null;

    const roles = pickArray(j["roles"]);
    const priorities = pickArray(j["priorities"]);
    const rules = pickArray(j["rules"]);
    const fallbacks = pickArray(j["fallbacks"]);
    const risks = pickArray(j["risks"]);

    return {
      meta: {
        expectedPax,
        peakStart,
        peakEnd,
        serviceDate: (j["service_date"] as string | null | undefined) ?? null,
      },
      cards: [
        {
          title: "Priorità",
          icon: <Sparkles className="h-4 w-4" />,
          items: priorities.map((x) => safeStr(x)).filter(Boolean),
          empty: "Nessuna priorità rilevata.",
        },
        {
          title: "Ruoli e aree",
          icon: <Shield className="h-4 w-4" />,
          items: roles
            .map((r) => {
              const o = pickObj(r) || {};
              const name = safeStr(o["name"]).trim();
              const role = safeStr(o["role"]).trim();
              const area = safeStr(o["area"]).trim();
              const notes = safeStr(o["notes"]).trim();
              const left = [name, role].filter(Boolean).join(" · ");
              const mid = area ? ` — ${area}` : "";
              const right = notes ? ` · ${notes}` : "";
              const s = `${left}${mid}${right}`.trim();
              return s || null;
            })
            .filter(Boolean) as string[],
          empty: "Nessun ruolo assegnato nel briefing.",
        },
        {
          title: "Rischi e mitigazioni",
          icon: <AlertTriangle className="h-4 w-4" />,
          items: risks
            .map((r) => {
              const o = pickObj(r) || {};
              const risk = safeStr(o["risk"]).trim();
              const mitigation = safeStr(o["mitigation"]).trim();
              if (!risk && !mitigation) return null;
              if (risk && mitigation) return `${risk} → ${mitigation}`;
              return risk || mitigation;
            })
            .filter(Boolean) as string[],
          empty: "Nessun rischio segnalato.",
        },
        {
          title: "Regole",
          icon: <Shield className="h-4 w-4" />,
          items: rules.map((x) => safeStr(x)).filter(Boolean),
          empty: "Nessuna regola specifica.",
        },
        {
          title: "Fallback",
          icon: <RotateCcw className="h-4 w-4" />,
          items: fallbacks.map((x) => safeStr(x)).filter(Boolean),
          empty: "Nessun fallback inserito.",
        },
      ],
    };
  }

  // debrief
  const wentWell = pickArray(j["what_went_well"])
    .map((x) => safeStr(x))
    .filter(Boolean);
  const issues = pickArray(j["issues"])
    .map((it) => {
      const o = pickObj(it) || {};
      const issue = safeStr(o["issue"]).trim();
      const impact = safeStr(o["impact"]).trim();
      const cause = safeStr(o["cause"]).trim();
      const fix = safeStr(o["fix"]).trim();
      const parts = [
        issue ? `Problema: ${issue}` : "",
        impact ? `Impatto: ${impact}` : "",
        cause ? `Causa: ${cause}` : "",
        fix ? `Fix: ${fix}` : "",
      ].filter(Boolean);
      return parts.length ? parts.join(" · ") : null;
    })
    .filter(Boolean) as string[];

  const metrics = pickObj(j["metrics"]) || {};
  const pax = (metrics["pax"] as number | null | undefined) ?? null;
  const wt = pickObj(metrics["wait_times"]) || {};
  const drinksMin = (wt["drinks_min"] as number | null | undefined) ?? null;
  const foodMin = (wt["food_min"] as number | null | undefined) ?? null;

  const actionItems = pickArray(j["action_items"])
    .map((a) => {
      const o = pickObj(a) || {};
      const owner = safeStr(o["owner"]).trim();
      const task = safeStr(o["task"]).trim();
      const due = safeStr(o["due"]).trim();
      const core = task || "";
      const suffix = [owner && `Owner: ${owner}`, due && `Scadenza: ${due}`]
        .filter(Boolean)
        .join(" · ");
      if (!core && !suffix) return null;
      return suffix ? `${core} — ${suffix}` : core;
    })
    .filter(Boolean) as string[];

  return {
    meta: {
      pax,
      drinksMin,
      foodMin,
      serviceDate: (j["service_date"] as string | null | undefined) ?? null,
    },
    cards: [
      {
        title: "Cosa ha funzionato",
        icon: <CheckCircle2 className="h-4 w-4" />,
        items: wentWell,
        empty: "Nessun highlight rilevato.",
      },
      {
        title: "Problemi e cause",
        icon: <AlertTriangle className="h-4 w-4" />,
        items: issues,
        empty: "Nessun problema rilevato.",
      },
      {
        title: "Azioni",
        icon: <Sparkles className="h-4 w-4" />,
        items: actionItems,
        empty: "Nessuna azione suggerita.",
      },
    ],
  };
}

function InnerPanel(props: { kind: Kind } & AutoResolved) {
  const { kind, restaurantId, shiftId, serviceDate } = props;

  const [lang, setLang] = useState<Lang>("auto");
  const [note, setNote] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [expandedId, setExpandedId] = useState<string | null>(null);

  // 🔒 Hidden staff-only mode (no UI toggle). Shortcut: Ctrl+Alt+D
  const [techMode, setTechMode] = useState(false);
  const [techOpenId, setTechOpenId] = useState<string | null>(null);

  // polling guards
  const pollInFlightRef = useRef(false);

  const busyJobs = useMemo(
    () => jobs.some((j) => isBusyStatus(j.status)),
    [jobs],
  );

  // load/persist techMode (staff)
  useEffect(() => {
    try {
      const v = localStorage.getItem("wepax.opsAudio.techMode");
      if (v === "1") setTechMode(true);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("wepax.opsAudio.techMode", techMode ? "1" : "0");
    } catch {}
  }, [techMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Alt+D toggles hidden details mode
      if (e.ctrlKey && e.altKey && (e.key === "d" || e.key === "D")) {
        e.preventDefault();
        setTechMode((v) => !v);
        setTechOpenId(null);
        setInfo((prev) => prev || null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function resetAudio() {
    setBlob(null);
    setError(null);
    setInfo(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  }

  function stopTracks() {
    try {
      streamRef.current?.getTracks()?.forEach((t) => t.stop());
    } catch {}
    streamRef.current = null;
  }

  async function startRecording() {
    setError(null);
    setInfo(null);

    try {
      resetAudio();

      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Questo browser non supporta la registrazione audio.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeCandidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/ogg",
      ];

      let mimeType = "";
      if (
        typeof MediaRecorder !== "undefined" &&
        typeof MediaRecorder.isTypeSupported === "function"
      ) {
        for (const m of mimeCandidates) {
          if (MediaRecorder.isTypeSupported(m)) {
            mimeType = m;
            break;
          }
        }
      }

      chunksRef.current = [];
      const rec = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      rec.onstop = () => {
        try {
          const type = mimeType || "audio/webm";
          const b = new Blob(chunksRef.current, { type });
          setBlob(b);
          const url = URL.createObjectURL(b);
          setPreviewUrl(url);
        } finally {
          stopTracks();
        }
      };

      recorderRef.current = rec;
      rec.start();
      setIsRecording(true);

      setInfo("Registra 10–30 secondi parlando chiaramente. Poi premi Stop.");
    } catch (e: unknown) {
      const err = e as { name?: string; message?: string } | null;
      const name = err?.name || "";
      if (name === "NotAllowedError") {
        setError(
          "Permesso microfono negato. Consenti il microfono nelle impostazioni del browser.",
        );
      } else if (name === "NotFoundError") {
        setError("Nessun microfono rilevato.");
      } else {
        setError(err?.message || "Impossibile avviare la registrazione.");
      }
      setIsRecording(false);
      recorderRef.current = null;
      stopTracks();
    }
  }

  function stopRecording() {
    setError(null);
    setInfo(null);

    try {
      const rec = recorderRef.current;
      if (!rec) return;
      if (rec.state !== "inactive") rec.stop();
    } catch (e: unknown) {
      const err = e as { message?: string } | null;
      setError(err?.message || "Errore stop registrazione.");
      stopTracks();
    } finally {
      recorderRef.current = null;
      setIsRecording(false);
    }
  }

  async function onPickFile(file: File | null) {
    setError(null);
    setInfo(null);
    resetAudio();
    if (!file) return;

    const b = new Blob([await file.arrayBuffer()], {
      type: file.type || "audio/webm",
    });
    setBlob(b);
    const url = URL.createObjectURL(b);
    setPreviewUrl(url);
    setInfo("Audio caricato. Consiglio: parlato chiaro, almeno 10–15 secondi.");
  }

  async function fetchJobs() {
    setLoadingJobs(true);
    setError(null);

    try {
      const { data, error: qErr } = await supabase
        .from("ops_audio_jobs")
        .select(
          "id,kind,status,lang,created_at,transcript,json_result,error_message,audio_object_path,target_id",
        )
        .eq("restaurant_id", restaurantId)
        .eq("shift_id", shiftId)
        .eq("kind", kind)
        .order("created_at", { ascending: false });

      if (qErr) throw qErr;
      setJobs((data ?? []) as JobRow[]);
    } catch (e: unknown) {
      const err = e as { message?: string } | null;
      setError(err?.message || "Errore caricamento.");
    } finally {
      setLoadingJobs(false);
    }
  }

  async function submit() {
    setError(null);
    setInfo(null);

    if (!blob) {
      setError("Registra o carica un audio prima di continuare.");
      return;
    }
    if (!restaurantId || !shiftId) {
      setError("Dati mancanti per completare l’operazione.");
      return;
    }

    setSubmitting(true);

    try {
      // 1) upload audio
      const ts = new Date().toISOString().replace(/[:.]/g, "-");
      const rnd = Math.random().toString(16).slice(2, 10);
      const ext = blob.type.includes("ogg") ? "ogg" : "webm";
      const objectPath = `${restaurantId}/ops/${kind}/shift_${shiftId}/${ts}-${rnd}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from("ops-audio")
        .upload(objectPath, blob, {
          contentType: blob.type || `audio/${ext}`,
          upsert: false,
        });

      if (upErr) throw upErr;

      // 2) enqueue via API (premium: niente insert diretto dal client)
      const payload = {
        restaurantId,
        shiftId,
        kind,
        lang,
        audioObjectPath: objectPath,
        inputText: note?.trim() || null,
      };

      const {
        data: { session },
        error: sessionErr,
      } = await supabase.auth.getSession();

      if (sessionErr) throw sessionErr;

      const accessToken = session?.access_token;
      if (!accessToken) {
        throw new Error(
          "Sessione scaduta. Rientra nel sistema e riprova.",
        );
      }

      const r = await fetch("/api/ops/audio/enqueue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
        body: JSON.stringify(payload),
      });

      const j = (await r.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        kicked?: boolean;
      } | null;
      if (!r.ok || !j?.ok) {
        throw new Error(j?.error || "Operazione non riuscita.");
      }

      resetAudio();
      setNote("");
      setInfo("Ricevuto. Sto preparando il riepilogo operativo…");

      await fetchJobs();

      // se l'elaborazione richiede qualche secondo: copy premium, zero dettagli tecnici
      if (j?.kicked === false) {
        setInfo(
          "Ricevuto. Elaborazione in corso: potrebbe richiedere qualche secondo.",
        );
      }
    } catch (e: unknown) {
      const err = e as { message?: string } | null;
      setError(err?.message || "Operazione non riuscita.");
    } finally {
      setSubmitting(false);
    }
  }

  // init load
  useEffect(() => {
    fetchJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, shiftId, kind]);

  // polling smart: se ci sono job busy, refresh
  useEffect(() => {
    if (!restaurantId || !shiftId) return;

    const id = window.setInterval(async () => {
      if (pollInFlightRef.current) return;
      if (!busyJobs) return;

      pollInFlightRef.current = true;
      try {
        await fetchJobs();
      } finally {
        pollInFlightRef.current = false;
      }
    }, 4500);

    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, shiftId, kind, busyJobs]);

  const title = kind === "briefing" ? "Briefing (audio)" : "Debrief (audio)";

  const [query, setQuery] = useState("");
  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((j) => {
      const hay = (
        safeStr(j.error_message) +
        " " +
        safeStr(j.transcript) +
        " " +
        safeStr(prettyJson(j.json_result))
      ).toLowerCase();
      return hay.includes(q);
    });
  }, [jobs, query]);

  return (
    <div className="w-full max-w-[1200px] mx-auto px-6 py-10 text-slate-100">
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-slate-300 text-sm">Servizio</div>
            <div className="text-3xl font-semibold">{title}</div>
            <div className="text-slate-400 text-sm">{serviceDate}</div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <div className="text-xs text-slate-300 mb-1">Lingua</div>
              <select
                className="bg-transparent outline-none text-sm text-slate-100"
                value={lang}
                onChange={(e) => setLang(e.target.value as Lang)}
              >
                {LANG_OPTIONS.map((o) => (
                  <option
                    key={o.value}
                    value={o.value}
                    className="bg-slate-950 text-slate-100"
                  >
                    {o.label}
                  </option>
                ))}
              </select>
              <div className="text-[11px] text-slate-500 mt-1">
                Consiglio: lascia Auto
              </div>
            </div>

            <button
              className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 hover:bg-white/10 flex items-center gap-2"
              onClick={fetchJobs}
              disabled={loadingJobs}
              type="button"
            >
              <RefreshCw
                className={cx("h-4 w-4", loadingJobs && "animate-spin")}
              />
              Aggiorna
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* LEFT: Capture */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center justify-between">
              <div className="font-semibold">Cattura audio</div>
              <div className="text-xs text-slate-400">
                Consiglio: 10–30 sec parlato chiaro
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              {!isRecording ? (
                <button
                  className="rounded-2xl bg-emerald-500/90 hover:bg-emerald-500 px-4 py-2 text-slate-950 font-semibold flex items-center gap-2"
                  onClick={startRecording}
                  type="button"
                >
                  <Mic className="h-4 w-4" />
                  Registra
                </button>
              ) : (
                <button
                  className="rounded-2xl bg-rose-500/90 hover:bg-rose-500 px-4 py-2 text-slate-950 font-semibold"
                  onClick={stopRecording}
                  type="button"
                >
                  Stop
                </button>
              )}

              <label className="rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-2 cursor-pointer flex items-center gap-2">
                <Upload className="h-4 w-4" />
                Carica audio
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => onPickFile(e.target.files?.[0] || null)}
                />
              </label>

              <button
                className="rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-2 flex items-center gap-2"
                onClick={resetAudio}
                type="button"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </div>

            {previewUrl && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-slate-400 mb-2">Anteprima</div>
                <audio controls src={previewUrl} className="w-full" />
              </div>
            )}

            <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-xs text-slate-400 mb-2">Nota opzionale</div>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  kind === "briefing"
                    ? "Esempio: focus 20–21, pax attesi, ruoli/aree..."
                    : "Esempio: cosa ha funzionato / problemi / azioni correttive..."
                }
                className="w-full h-24 bg-transparent outline-none text-sm"
              />
              <div className="mt-2 text-[11px] text-slate-500">
                Se l’audio è troppo corto o poco chiaro, verrà scartato per
                evitare risultati inutili.
              </div>
            </div>

            <button
              className={cx(
                "mt-4 w-full rounded-2xl px-4 py-3 font-semibold",
                submitting
                  ? "bg-indigo-500/50"
                  : "bg-indigo-500/90 hover:bg-indigo-500",
              )}
              onClick={submit}
              disabled={submitting}
              type="button"
            >
              {submitting ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Analisi in corso…
                </span>
              ) : (
                "Analizza audio"
              )}
            </button>

            {error && (
              <div className="mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
                {error}
              </div>
            )}
            {info && (
              <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                {info}
              </div>
            )}
          </div>

          {/* RIGHT: Results */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="font-semibold">Riepiloghi</div>
              <div className="relative w-full max-w-[340px]">
                <input
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-sm outline-none"
                  placeholder="Cerca…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {loadingJobs ? (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Caricamento…
                  </span>
                </div>
              ) : filteredJobs.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                  Nessun riepilogo disponibile. Registra o carica un audio per
                  iniziare.
                </div>
              ) : (
                filteredJobs.map((j) => {
                  const isExpanded = expandedId === j.id;
                  const showTech = techMode && techOpenId === j.id;

                  const extracted = getPlanCards(kind, j.json_result);
                  const meta = extracted.meta as Record<string, unknown>;

                  const metaPills: string[] = [];
                  if (kind === "briefing") {
                    const expected = meta?.["expectedPax"];
                    const ps = meta?.["peakStart"];
                    const pe = meta?.["peakEnd"];
                    if (expected !== null && expected !== undefined)
                      metaPills.push(`Pax attesi: ${String(expected)}`);
                    if (ps || pe)
                      metaPills.push(
                        `Picco: ${String(ps || "—")}–${String(pe || "—")}`,
                      );
                  } else {
                    const pax = meta?.["pax"];
                    const dm = meta?.["drinksMin"];
                    const fm = meta?.["foodMin"];
                    if (pax !== null && pax !== undefined)
                      metaPills.push(`Pax: ${String(pax)}`);
                    if (dm !== null && dm !== undefined)
                      metaPills.push(`Drink: ${String(dm)}m`);
                    if (fm !== null && fm !== undefined)
                      metaPills.push(`Food: ${String(fm)}m`);
                  }

                  return (
                    <div
                      key={j.id}
                      className="rounded-2xl border border-white/10 bg-black/20 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="text-sm font-semibold">
                            {formatHHMM(j.created_at)}
                          </div>
                          {statusBadge(j.status)}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            className="text-xs rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1 inline-flex items-center gap-2"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : j.id)
                            }
                            type="button"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                            Apri
                          </button>

                          {techMode && (
                            <button
                              className="text-xs rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1 inline-flex items-center gap-2"
                              onClick={() =>
                                setTechOpenId(showTech ? null : j.id)
                              }
                              type="button"
                            >
                              Dettagli
                            </button>
                          )}
                        </div>
                      </div>

                      {j.status === "error" && j.error_message && (
                        <div className="mt-3">
                          <div className="text-sm text-rose-200">
                            {j.error_message}
                          </div>

                          {isTranscriptQualityError(j.error_message) && (
                            <div className="mt-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100">
                              <div className="font-semibold mb-2">
                                Suggerimenti rapidi
                              </div>
                              <ul className="list-disc pl-5 space-y-1 text-amber-100/90">
                                <li>
                                  Registra almeno 10–15 secondi parlando
                                  chiaramente.
                                </li>
                                <li>
                                  Controlla che il microfono corretto sia
                                  selezionato in Windows.
                                </li>
                                <li>
                                  Evita rumore/musica: possono “sporcare” il
                                  parlato.
                                </li>
                                <li>
                                  Riascolta l’Anteprima: se è quasi muta, verrà
                                  scartata.
                                </li>
                              </ul>
                            </div>
                          )}
                        </div>
                      )}

                      {!!metaPills.length && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {metaPills.map((p, idx) => (
                            <span
                              key={idx}
                              className="text-[11px] rounded-full border border-white/10 bg-white/5 px-2 py-1 text-slate-200/90"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      )}

                      {isExpanded && j.status === "done" && (
                        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {extracted.cards.map((c, idx) => (
                            <div
                              key={idx}
                              className="rounded-2xl border border-white/10 bg-black/30 p-4"
                            >
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-slate-200/90">
                                  {c.icon}
                                </span>
                                <div className="font-semibold">{c.title}</div>
                              </div>

                              {c.items.length === 0 ? (
                                <div className="text-sm text-slate-400">
                                  {c.empty}
                                </div>
                              ) : (
                                <ul className="text-sm text-slate-200/90 space-y-2">
                                  {c.items.slice(0, 10).map((it, i) => (
                                    <li key={i} className="leading-relaxed">
                                      <span className="text-slate-400 mr-2">
                                        •
                                      </span>
                                      {it}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {isExpanded && j.status !== "done" && (
                        <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4 text-sm text-slate-300">
                          Sto preparando il riepilogo. Torna qui tra qualche
                          secondo.
                        </div>
                      )}

                      {showTech && (
                        <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4">
                          <div className="text-xs text-slate-400 mb-2">
                            Dettagli
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                              <div className="text-[11px] text-slate-400 mb-2">
                                Trascrizione
                              </div>
                              <div className="text-xs text-slate-200 whitespace-pre-wrap">
                                {j.transcript
                                  ? j.transcript
                                  : "Non disponibile."}
                              </div>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-black/20 p-3 overflow-auto">
                              <div className="text-[11px] text-slate-400 mb-2">
                                Struttura
                              </div>
                              <pre className="text-xs text-slate-200">
                                {prettyJson(j.json_result ?? {})}
                              </pre>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OpsAudioEnterprisePanel(props: {
  // Backward compatible
  kind?: Kind;
  restaurantId?: string;
  shiftId?: string;
  serviceDate?: string; // YYYY-MM-DD

  // New: cockpit-friendly (tabs)
  initialTab?: Kind;
  showTabs?: boolean; // default: true when kind not passed
}) {
  const {
    kind,
    restaurantId: restaurantIdProp,
    shiftId: shiftIdProp,
    serviceDate: serviceDateProp,
    initialTab = "briefing",
    showTabs,
  } = props;

  // Restaurant from store (SaaS-ready)
  const storeRestaurantId = useRestaurantStore(
    (s: any) => s.restaurantId || s.restaurant?.id || null,
  );

  const [activeKind, setActiveKind] = useState<Kind>(kind ?? initialTab);

  const [resolved, setResolved] = useState<AutoResolved | null>(null);
  const [resErr, setResErr] = useState<string | null>(null);
  const [resBusy, setResBusy] = useState(false);

  const effectiveShowTabs = showTabs ?? !kind;

  // Resolve: restaurantId + serviceDate + shiftId
  useEffect(() => {
    let alive = true;

    async function run() {
      setResErr(null);

      setResBusy(true);

      try {
        const rId = await resolveRestaurantIdForOpsAudio({
          propRestaurantId: restaurantIdProp,
          storeRestaurantId,
        });

        if (!alive) return;

        if (!rId) {
          setResolved(null);
          setResErr("Ristorante non riconosciuto. Rientra nel sistema e riprova.");
          return;
        }

        const svc = (serviceDateProp || getRomeISODate()).trim();
        const sId = (shiftIdProp || "").trim();

        const shift = sId || (await rpcGetOrCreateShiftToday(rId));
        if (!alive) return;
        setResolved({ restaurantId: rId, shiftId: shift, serviceDate: svc });
      } catch (e: unknown) {
        const err = e as { message?: string } | null;
        if (!alive) return;
        setResolved(null);
        setResErr(err?.message || "Impossibile risolvere lo shift di oggi.");
      } finally {
        if (alive) setResBusy(false);
      }
    }

    run();
    return () => {
      alive = false;
    };
  }, [restaurantIdProp, shiftIdProp, serviceDateProp, storeRestaurantId]);

  // keep tab in sync if parent passes kind
  useEffect(() => {
    if (kind) setActiveKind(kind);
  }, [kind]);

  if (!resolved) {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-6 py-10 text-slate-100">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
          <div className="text-xl font-semibold">OPS Audio</div>
          <div className="text-slate-400 text-sm mt-1">
            Briefing e Debrief del servizio, collegati automaticamente allo
            shift di oggi.
          </div>

          <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
            {!restaurantIdProp && !storeRestaurantId ? (
              <>Seleziona un ristorante (manca restaurantId nello store).</>
            ) : resBusy ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Preparazione turno…
              </span>
            ) : resErr ? (
              <span className="text-rose-200">{resErr}</span>
            ) : (
              <>Preparazione turno…</>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {effectiveShowTabs && (
        <div className="w-full max-w-[1200px] mx-auto px-6 pt-8">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveKind("briefing")}
              className={cx(
                "rounded-2xl px-4 py-2 border text-sm font-semibold",
                activeKind === "briefing"
                  ? "border-emerald-300/60 bg-emerald-500/15 text-emerald-100"
                  : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10",
              )}
            >
              Briefing
            </button>
            <button
              type="button"
              onClick={() => setActiveKind("debrief")}
              className={cx(
                "rounded-2xl px-4 py-2 border text-sm font-semibold",
                activeKind === "debrief"
                  ? "border-indigo-300/60 bg-indigo-500/15 text-indigo-100"
                  : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10",
              )}
            >
              Debrief
            </button>
          </div>
        </div>
      )}

      <InnerPanel
        kind={activeKind}
        restaurantId={resolved.restaurantId}
        shiftId={resolved.shiftId}
        serviceDate={resolved.serviceDate}
      />
    </div>
  );
}
