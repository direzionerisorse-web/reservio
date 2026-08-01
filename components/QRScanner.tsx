// components/QRScanner.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Clock, AlertTriangle, X as XIcon } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

type ScanState = "idle" | "scanning" | "success" | "error";

interface ScannedReservation {
  id: string;
  name?: string | null;
  date?: string | null;
  time?: string | null;
  area?: string | null;
  table_number?: number | null;
  status?: string | null;
  checked_in_at?: string | null;
  pax?: number | null;
  restaurant_id?: string | null;
}

export default function QRScanner() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const scanFrameRef = useRef<number | null>(null);
  const workerRef = useRef<Worker | null>(null);

  const scanStateRef = useRef<ScanState>("idle");
  const processingRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const lastScanRef = useRef<{ id: string; ts: number } | null>(null);
  const lastFrameTsRef = useRef(0);

  const [scanState, setScanState] = useState<ScanState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reservation, setReservation] = useState<ScannedReservation | null>(
    null,
  );
  const [alreadyChecked, setAlreadyChecked] = useState(false);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [overstay, setOverstay] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // keep ref in sync
  useEffect(() => {
    scanStateRef.current = scanState;
  }, [scanState]);

  // -------- AUDIO --------
  const audioCtxRef = useRef<AudioContext | null>(null);

  const ensureAudioContext = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (
        window.AudioContext || (window as any).webkitAudioContext
      )();
    }
    return audioCtxRef.current;
  };

  const playDing = () => {
    try {
      const ctx = ensureAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.25, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      // ignore
    }
  };

  const playErrorBeep = () => {
    try {
      const ctx = ensureAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // ignore
    }
  };

  // -------- TIMER PERMANENZA --------
  useEffect(() => {
    if (!reservation?.checked_in_at) {
      setElapsedSeconds(0);
      setOverstay(false);
      return;
    }

    const start = new Date(reservation.checked_in_at).getTime();

    const updateElapsed = () => {
      const diff = Math.floor((Date.now() - start) / 1000);
      setElapsedSeconds(diff);
      if (diff >= 7200) setOverstay(true); // 2 ore
    };

    updateElapsed();
    const interval = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(interval);
  }, [reservation?.checked_in_at]);

  // -------- WEB WORKER (creato una sola volta) --------
  useEffect(() => {
    if (typeof window === "undefined") return;

    const worker = new Worker(
      new URL("../workers/qr-decoder.worker.ts", import.meta.url),
      {
        type: "module",
      },
    );

    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent) => {
      const { type, data } = event.data || {};
      if (type === "qr" && typeof data === "string") {
        if (scanStateRef.current !== "scanning") return;
        if (processingRef.current) return;
        if (Date.now() < cooldownUntilRef.current) return;
        // ✅ evita warning/promesse non gestite
        void handleQrDetected(data);
      }
    };

    return () => {
      try {
        worker.terminate();
      } catch {
        // ignore
      }
      workerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // -------- CAMERA --------
  const startCamera = async () => {
    try {
      setErrorMessage(null);
      setReservation(null);
      setAlreadyChecked(false);
      setShowModal(false);

      // ✅ sblocca audio su browser che tengono AudioContext "suspended"
      try {
        const ctx = ensureAudioContext();
        if (ctx.state === "suspended") await ctx.resume();
      } catch {
        // ignore
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setScanState("scanning");
      startScanLoop();
    } catch (err) {
      console.error(err);
      setScanState("error");
      setErrorMessage("Impossibile accedere alla fotocamera.");
    }
  };

  const stopCamera = () => {
    if (scanFrameRef.current != null) {
      cancelAnimationFrame(scanFrameRef.current);
      scanFrameRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // -------- SCAN LOOP (throttle + no copie inutili) --------
  const startScanLoop = () => {
    const scan = () => {
      scanFrameRef.current = requestAnimationFrame(scan);

      if (scanStateRef.current !== "scanning") return;
      if (processingRef.current) return;

      const now = performance.now();
      if (now - lastFrameTsRef.current < 85) return;
      lastFrameTsRef.current = now;

      try {
        if (!videoRef.current || !canvasRef.current || !workerRef.current)
          return;

        const video = videoRef.current;
        const canvas = canvasRef.current;

        // ✅ fix TS: ctx tipizzato correttamente (niente RenderingContext union)
        const ctx = canvas.getContext("2d", {
          willReadFrequently: true,
        }) as CanvasRenderingContext2D | null;

        if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) return;

        const scale = 0.4;
        const w = Math.max(320, Math.floor(video.videoWidth * scale));
        const h = Math.max(180, Math.floor(video.videoHeight * scale));

        canvas.width = w;
        canvas.height = h;

        ctx.drawImage(video, 0, 0, w, h);

        const imageData = ctx.getImageData(0, 0, w, h);
        const buf = imageData.data.buffer;

        workerRef.current.postMessage(
          { type: "frame", width: w, height: h, data: buf },
          [buf],
        );
      } catch (err) {
        console.error("ScanLoop error:", err);
      }
    };

    if (scanFrameRef.current == null) {
      scanFrameRef.current = requestAnimationFrame(scan);
    }
  };

  // -------- PARSER LEGACY (solo per estrarre UUID e passarla al backend) --------
  const parseReservationIdLegacy = (raw: string): string | null => {
    const m = raw.match(
      /([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/i,
    );
    return m?.[1] ? m[1] : null;
  };

  // -------- HANDLER QR --------
  const handleQrDetected = async (rawData: string) => {
    processingRef.current = true;

    try {
      const { data: sessionRes } = await supabase.auth.getSession();
      const accessToken = sessionRes?.session?.access_token;

      if (!accessToken) {
        playErrorBeep();
        setScanState("error");
        setErrorMessage("Sessione scaduta. Effettua di nuovo il login.");
        stopCamera();
        return;
      }

      // 1) tenta con rawData (premium / URL / JSON)
      let json: any = null;
      let res = await fetch("/api/checkin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ qrData: rawData }),
      });

      json = await res.json().catch(() => null);

      // 2) fallback legacy: se fallisce e c'è UUID nudo
      if (!res.ok || !json?.success) {
        const legacyId = parseReservationIdLegacy(rawData);
        if (legacyId) {
          res = await fetch("/api/checkin", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({ qrData: legacyId }),
          });
          json = await res.json().catch(() => null);
        }
      }

      if (!json || typeof json.success !== "boolean") {
        playErrorBeep();
        setScanState("error");
        setErrorMessage("Risposta non valida dal server.");
        cooldownUntilRef.current = Date.now() + 1500;
        return;
      }

      // success può essere true anche se alreadyChecked
      if (json.success && json.reservation) {
        const r = json.reservation as ScannedReservation;
        const now = Date.now();

        if (
          lastScanRef.current &&
          lastScanRef.current.id === r.id &&
          now - lastScanRef.current.ts < 2500
        ) {
          playErrorBeep();
          setScanState("error");
          setErrorMessage("QR già letto (attendi un attimo).");
          cooldownUntilRef.current = Date.now() + 1200;
          return;
        }

        lastScanRef.current = { id: r.id, ts: now };

        setReservation(r);
        setAlreadyChecked(!!json.alreadyChecked);
        setErrorMessage(null);

        playDing();
        setShowModal(true);
        setScanState("success");
        stopCamera();
        return;
      }

      // errori applicativi (non membro, annullata, ecc.)
      playErrorBeep();
      setScanState("error");
      setErrorMessage(json.message || "QR non valido.");
      cooldownUntilRef.current = Date.now() + 1500;
    } catch (err) {
      console.warn("QR checkin error:", err);
      playErrorBeep();
      setScanState("error");
      setErrorMessage("Errore durante la lettura.");
      cooldownUntilRef.current = Date.now() + 1500;
    } finally {
      processingRef.current = false;
    }
  };

  const handleReset = () => {
    setReservation(null);
    setErrorMessage(null);
    setElapsedSeconds(0);
    setOverstay(false);
    setAlreadyChecked(false);
    setShowModal(false);
    setScanState("idle");
  };

  const handleCloseModal = () => {
    setShowModal(false);
    handleReset();
    startCamera();
  };

  const areaColorClass = (area?: string | null) => {
    if (!area) return "text-amber-300";
    const a = area.toLowerCase();
    if (a.includes("rist")) return "text-sky-300";
    if (a.includes("bouv")) return "text-rose-300";
    if (a.includes("veranda") || a.includes("giardino"))
      return "text-emerald-300";
    return "text-amber-300";
  };

  const formatDuration = (seconds: number) =>
    new Date(seconds * 1000).toISOString().substring(11, 19);

  const buttonLabel = useMemo(() => {
    if (scanState === "scanning") return "Ferma scanner";
    return "Avvia scanner";
  }, [scanState]);

  // -------- UI --------
  return (
    <div className="relative max-w-5xl mx-auto mt-8 rounded-2xl border border-white/10 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 shadow-2xl">
      {/* HEADER */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-bold">Check-in QR Code</h2>
          <p className="text-xs text-slate-400">
            Inquadra il QR della prenotazione (uso interno). Endpoint:{" "}
            <span className="text-slate-200 font-semibold">/api/checkin</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (scanState === "scanning") {
              stopCamera();
              setScanState("idle");
            } else {
              startCamera();
            }
          }}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-semibold bg-cyan-500 text-black hover:bg-cyan-400"
        >
          <Camera className="w-4 h-4" />
          {buttonLabel}
        </button>
      </div>

      {/* CAMERA */}
      <div className="relative rounded-xl overflow-hidden border border-white/10 bg-slate-900/60 aspect-video">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          playsInline
          muted
        />
        <canvas ref={canvasRef} className="hidden" />

        {scanState === "scanning" && (
          <div className="absolute inset-8 rounded-xl border-2 border-cyan-400 shadow-[0_0_25px_rgba(34,211,238,0.5)] pointer-events-none">
            <div className="absolute inset-x-0 top-1/3 h-[2px] bg-gradient-to-r from-transparent via-cyan-300 to-transparent animate-[scanline_1.8s_linear_infinite]" />
          </div>
        )}
      </div>

      {/* TIMER PERMANENZA */}
      <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800/80">
            <Clock className="w-4 h-4 text-slate-200" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              Permanenza al tavolo
            </p>
            <p className="text-lg font-mono font-bold text-slate-50">
              {reservation?.checked_in_at
                ? formatDuration(elapsedSeconds)
                : "--:--:--"}
            </p>
          </div>
        </div>

        {overstay && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
            <AlertTriangle className="w-4 h-4" />
            <span>
              Permanenza oltre 2 ore · Verificare la situazione al tavolo
            </span>
          </div>
        )}
      </div>

      {/* MODAL */}
      {showModal && reservation && (
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center">
          <div className="max-w-xl w-full bg-slate-950 border border-amber-500/40 rounded-3xl shadow-amber-500/30 shadow-xl p-6 relative">
            <button
              onClick={handleCloseModal}
              className="absolute top-4 right-4 bg-slate-900/80 p-2 rounded-full"
              type="button"
            >
              <XIcon className="w-4 h-4 text-white" />
            </button>

            <div className="text-center space-y-4">
              <div className="text-2xl font-bold text-white">
                {reservation.name || "Prenotazione"}
              </div>

              {alreadyChecked ? (
                <div className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100">
                  <span className="h-2 w-2 rounded-full bg-cyan-300" />
                  Check-in già registrato (confermato)
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-300" />
                  Check-in eseguito ora
                </div>
              )}

              <div className="flex justify-center gap-4 flex-wrap">
                <div className="px-4 py-2 rounded-xl bg-slate-800 text-white text-sm">
                  Ora prenotazione: <b>{reservation.time || "—"}</b>
                </div>
                <div className="px-4 py-2 rounded-xl bg-slate-800 text-white text-sm">
                  Pax: <b>{reservation.pax ?? "—"}</b>
                </div>
                {reservation.area && (
                  <div className="px-4 py-2 rounded-xl bg-slate-800 text-white text-sm">
                    Area:{" "}
                    <b className={areaColorClass(reservation.area)}>
                      {reservation.area}
                    </b>
                  </div>
                )}
              </div>

              <div className="text-amber-300 text-xs uppercase tracking-widest">
                Tavolo
              </div>
              <div className="text-6xl font-black text-amber-300">
                {typeof reservation.table_number === "number"
                  ? reservation.table_number
                  : "—"}
              </div>

              <button
                onClick={handleCloseModal}
                className="mt-6 px-6 py-3 rounded-full bg-amber-400 text-black font-bold"
                type="button"
              >
                Chiudi e passa al prossimo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ERRORI */}
      {errorMessage && (
        <p className="mt-4 text-xs text-red-400 border border-red-500/40 bg-red-500/5 rounded-xl px-3 py-2">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
