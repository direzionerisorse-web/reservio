'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  RefreshCw,
  X as XIcon,
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { updateReservationStatus } from '@/lib/supabase';

type ScanState = 'idle' | 'scanning' | 'success' | 'error';

interface ScannedReservation {
  id: string;
  name?: string | null;
  time?: string | null;
  area?: string | null;
  table_number?: string | null;
  status?: string | null;
  check_in_at?: string | null;
  pax?: number | null;
}

export default function QRScanner() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanFrameRef = useRef<number | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const lastScanRef = useRef<{ id: string; ts: number } | null>(null);

  const [scanState, setScanState] = useState<ScanState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reservation, setReservation] = useState<ScannedReservation | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [overstay, setOverstay] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // -------- AUDIO --------
  const audioCtxRef = useRef<AudioContext | null>(null);

  const ensureAudioContext = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext ||
        (window as any).webkitAudioContext)();
    }
    return audioCtxRef.current;
  };

  const playDing = () => {
    try {
      const ctx = ensureAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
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

      osc.type = 'square';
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
    if (!reservation?.check_in_at) {
      setElapsedSeconds(0);
      setOverstay(false);
      return;
    }

    const start = new Date(reservation.check_in_at).getTime();

    const updateElapsed = () => {
      const diff = Math.floor((Date.now() - start) / 1000);
      setElapsedSeconds(diff);
      if (diff >= 7200) setOverstay(true); // 2 ore
    };

    updateElapsed();
    const interval = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(interval);
  }, [reservation?.check_in_at]);

  // -------- WEB WORKER --------
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const worker = new Worker(
      new URL('../workers/qr-decoder.worker.ts', import.meta.url),
      { type: 'module' }
    );

    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent) => {
      const { type, data } = event.data || {};
      if (type === 'qr' && typeof data === 'string' && scanState === 'scanning') {
        handleQrDetected(data);
      }
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [scanState]);

  // -------- CAMERA --------
  const startCamera = async () => {
    try {
      setScanState('scanning');
      setErrorMessage(null);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      startScanLoop();
    } catch (err) {
      console.error(err);
      setScanState('error');
      setErrorMessage('Impossibile accedere alla fotocamera.');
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

    setScanState('idle');
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  // -------- SCAN LOOP (VERSIONE STABILE) --------
  const startScanLoop = () => {
    const scan = () => {
      try {
        if (!videoRef.current || !canvasRef.current || !workerRef.current) {
          scanFrameRef.current = requestAnimationFrame(scan);
          return;
        }

        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) {
          scanFrameRef.current = requestAnimationFrame(scan);
          return;
        }

        // Riduzione risoluzione per limitare consumo memoria
        const scale = 0.45;
        const w = Math.floor(video.videoWidth * scale);
        const h = Math.floor(video.videoHeight * scale);

        canvas.width = w;
        canvas.height = h;

        ctx.drawImage(video, 0, 0, w, h);

        const imageData = ctx.getImageData(0, 0, w, h);
        const buffer = new Uint8ClampedArray(imageData.data);

        workerRef.current.postMessage(
          {
            type: 'frame',
            width: w,
            height: h,
            data: buffer.buffer,
          },
          [buffer.buffer] // transfer, non copia
        );
      } catch (err) {
        console.error('ScanLoop error:', err);
      }

      scanFrameRef.current = requestAnimationFrame(scan);
    };

    scanFrameRef.current = requestAnimationFrame(scan);
  };

  // -------- PARSER LEGACY --------
  const parseReservationId = (raw: string): string | null => {
    const urlMatch = raw.match(/reservation[_-]id=([0-9a-fA-F-]{10,})/);
    if (urlMatch?.[1]) return urlMatch[1];

    const simpleMatch = raw.match(/RESERVATION[:#]([0-9a-fA-F-]{10,})/);
    if (simpleMatch?.[1]) return simpleMatch[1];

    if (/^[0-9a-fA-F-]{10,}$/.test(raw.trim())) return raw.trim();

    return null;
  };

  // -------- HANDLER QR --------
  const handleQrDetected = async (rawData: string) => {
    // 1) Tentativo PREMIUM via /api/checkin
    try {
      const res = await fetch('/api/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qr: rawData }),
      });

      const json = await res.json();

      if (json && 'success' in json) {
        if (json.success && json.reservation) {
          const r = json.reservation as ScannedReservation;

          // Anti doppia lettura sullo stesso QR in pochi secondi
          const now = Date.now();
          if (
            lastScanRef.current &&
            lastScanRef.current.id === r.id &&
            now - lastScanRef.current.ts < 8000
          ) {
            playErrorBeep();
            setScanState('error');
            setErrorMessage('Check-in già effettuato.');
            stopCamera();
            return;
          }

          lastScanRef.current = { id: r.id, ts: now };
          setReservation(r);
          playDing();
          setShowModal(true);
          stopCamera();
          setScanState('success');
          return;
        }

        // QR valido ma non per il check-in
        if (!json.success) {
          playErrorBeep();
          setScanState('error');
          setErrorMessage(json.message || 'QR non valido.');
          stopCamera();
          return;
        }
      }
    } catch (err) {
      console.warn('Premium QR fallback...', err);
    }

    // 2) Fallback Legacy (vecchi QR)
    const id = parseReservationId(rawData);
    if (!id) {
      playErrorBeep();
      setScanState('error');
      setErrorMessage('QR non valido.');
      stopCamera();
      return;
    }

    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('id, name, time, area, table_number, status, check_in_at, pax')
        .eq('id', id)
        .single();

      if (error || !data) {
        playErrorBeep();
        setScanState('error');
        setErrorMessage('Prenotazione non trovata.');
        return;
      }

      const nowIso = new Date().toISOString();
      const needsCheckIn = !data.check_in_at;

      const {
        reservation: updated,
        error: updErr,
      } = await updateReservationStatus(id, {
        status: 'completed',
        check_in_at: needsCheckIn ? nowIso : data.check_in_at,
      });

      if (updErr) {
        playErrorBeep();
        setScanState('error');
        setErrorMessage('Errore check-in.');
        return;
      }

      const r = (updated || data) as ScannedReservation;
      const now = Date.now();

      if (
        lastScanRef.current &&
        lastScanRef.current.id === r.id &&
        now - lastScanRef.current.ts < 8000
      ) {
        playErrorBeep();
        setScanState('error');
        setErrorMessage('Check-in già effettuato.');
        return;
      }

      lastScanRef.current = { id: r.id, ts: now };
      setReservation(r);
      playDing();
      setShowModal(true);
      setScanState('success');
    } catch (err) {
      playErrorBeep();
      setScanState('error');
      setErrorMessage('Errore durante la lettura.');
    }
  };

  // -------- CHECKOUT --------
  const handleCheckout = async () => {
    if (!reservation?.id) return;

    setIsUpdating(true);
    setErrorMessage(null);

    try {
      const nowIso = new Date().toISOString();

      const { reservation: updated, error } = await updateReservationStatus(
        reservation.id,
        { status: 'completed', check_out_at: nowIso }
      );

      if (error) {
        setErrorMessage('Errore nel check-out.');
        return;
      }

      setReservation((updated || reservation) as ScannedReservation);
    } catch (err) {
      setErrorMessage('Errore imprevisto nel check-out.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleReset = () => {
    setReservation(null);
    setErrorMessage(null);
    setElapsedSeconds(0);
    setOverstay(false);
    setScanState('idle');
    setShowModal(false);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    handleReset();
    startCamera();
  };

  const areaColorClass = (area?: string | null) => {
    if (!area) return 'text-amber-300';
    const a = area.toLowerCase();
    if (a.includes('rist')) return 'text-sky-300';
    if (a.includes('bouv')) return 'text-rose-300';
    if (a.includes('veranda') || a.includes('giardino'))
      return 'text-emerald-300';
    return 'text-amber-300';
  };

  const formatDuration = (seconds: number) =>
    new Date(seconds * 1000).toISOString().substring(11, 19);

  // ------------- UI -------------
  return (
    <div className="relative max-w-5xl mx-auto mt-8 rounded-2xl border border-white/10 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 shadow-2xl">
      {/* HEADER */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-bold">Check-in QR Code</h2>
          <p className="text-xs text-slate-400">
            Inquadra il QR della prenotazione.
          </p>
        </div>

        <button
          type="button"
          onClick={scanState === 'scanning' ? stopCamera : startCamera}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-semibold bg-cyan-500 text-black hover:bg-cyan-400"
        >
          <Camera className="w-4 h-4" />
          {scanState === 'scanning' ? 'Ferma scanner' : 'Avvia scanner'}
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

        {/* OVERLAY */}
        {scanState === 'scanning' && (
          <div className="absolute inset-8 rounded-xl border-2 border-cyan-400 shadow-[0_0_25px_rgba(34,211,238,0.5)] pointer-events-none">
            <div className="absolute inset-x-0 top-1/3 h-[2px] bg-gradient-to-r from-transparent via-cyan-300 to-transparent animate-[scanline_1.8s_linear_infinite]" />
          </div>
        )}
      </div>

      {/* INFO + TIMER (se vuoi li possiamo riattivare/espandere qui) */}
      {/* Esempio di blocco timer/permanenza:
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
              {reservation?.check_in_at ? formatDuration(elapsedSeconds) : '--:--:--'}
            </p>
          </div>
        </div>
        {overstay && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
            <AlertTriangle className="w-4 h-4" />
            <span>Permanenza oltre 2 ore · Verificare la situazione al tavolo</span>
          </div>
        )}
      </div>
      */}

      {/* MODAL */}
      {showModal && reservation && (
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center">
          <div className="max-w-xl w-full bg-slate-950 border border-amber-500/40 rounded-3xl shadow-amber-500/30 shadow-xl p-6 relative">
            <button
              onClick={handleCloseModal}
              className="absolute top-4 right-4 bg-slate-900/80 p-2 rounded-full"
            >
              <XIcon className="w-4 h-4 text-white" />
            </button>

            <div className="text-center space-y-4">
              <div className="text-2xl font-bold text-white">
                {reservation.name}
              </div>

              <div className="flex justify-center gap-4 flex-wrap">
                <div className="px-4 py-2 rounded-xl bg-slate-800 text-white text-sm">
                  Ora: <b>{reservation.time}</b>
                </div>
                <div className="px-4 py-2 rounded-xl bg-slate-800 text-white text-sm">
                  Pax: <b>{reservation.pax}</b>
                </div>
                {reservation.area && (
                  <div className="px-4 py-2 rounded-xl bg-slate-800 text-white text-sm">
                    Area:{' '}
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
                {reservation.table_number || '—'}
              </div>

              <button
                onClick={handleCloseModal}
                className="mt-6 px-6 py-3 rounded-full bg-amber-400 text-black font-bold"
              >
                Chiudi e passa al prossimo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* eventuali errori sotto */}
      {errorMessage && (
        <p className="mt-4 text-xs text-red-400 border border-red-500/40 bg-red-500/5 rounded-xl px-3 py-2">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
