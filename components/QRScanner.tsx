'use client'


import { useEffect, useRef, useState } from 'react'
import { Camera, CheckCircle2, Clock, XCircle, AlertTriangle, RefreshCw } from 'lucide-react'
import jsQR from 'jsqr'
import { supabase } from '@/lib/supabaseClient'
import { updateReservationStatus } from '@/lib/supabase'


type ScanState = 'idle' | 'scanning' | 'success' | 'error'


interface ScannedReservation {
  id: string
  name?: string | null
  time?: string | null
  area?: string | null
  table_number?: string | null
  status?: string | null
  check_in_at?: string | null
}


export default function QRScanner() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanFrameRef = useRef<number | null>(null)


  const [scanState, setScanState] = useState<ScanState>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reservation, setReservation] = useState<ScannedReservation | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [overstay, setOverstay] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)


  // Timer permanenza (parte da check_in_at)
  useEffect(() => {
    if (!reservation?.check_in_at) {
      setElapsedSeconds(0)
      setOverstay(false)
      return
    }


    const start = new Date(reservation.check_in_at).getTime()


    const updateElapsed = () => {
      const diff = Math.floor((Date.now() - start) / 1000)
      setElapsedSeconds(diff)
      // 2 ore = 7200 secondi
      if (diff >= 7200) {
        setOverstay(true)
      }
    }


    updateElapsed()
    const intervalId = window.setInterval(updateElapsed, 1000)


    return () => window.clearInterval(intervalId)
  }, [reservation?.check_in_at])


  // Avvio camera
  const startCamera = async () => {
    try {
      setScanState('scanning')
      setErrorMessage(null)


      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }


      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
        },
      })


      streamRef.current = stream


      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }


      startScanLoop()
    } catch (err) {
      console.error(err)
      setScanState('error')
      setErrorMessage('Impossibile accedere alla fotocamera. Controlla i permessi.')
    }
  }


  const stopCamera = () => {
    if (scanFrameRef.current != null) {
      cancelAnimationFrame(scanFrameRef.current)
      scanFrameRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }
    setScanState('idle')
  }


  useEffect(() => {
    return () => {
      stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])


  const startScanLoop = () => {
    const scan = () => {
      if (!videoRef.current || !canvasRef.current) {
        scanFrameRef.current = requestAnimationFrame(scan)
        return
      }


      const video = videoRef.current
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')


      if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) {
        scanFrameRef.current = requestAnimationFrame(scan)
        return
      }


      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)


      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR(imageData.data, canvas.width, canvas.height)


      if (code?.data) {
        handleQrDetected(code.data)
      } else {
        scanFrameRef.current = requestAnimationFrame(scan)
      }
    }


    scanFrameRef.current = requestAnimationFrame(scan)
  }


  // Estrae l'ID prenotazione dal contenuto del QR
  const parseReservationId = (raw: string): string | null => {
    // 1) URL tipo https://…/checkin?reservation_id=UUID
    const urlMatch = raw.match(/reservation[_-]id=([0-9a-fA-F-]{10,})/)
    if (urlMatch?.[1]) return urlMatch[1]


    // 2) formato semplice RESERVATION:<id>
    const simpleMatch = raw.match(/RESERVATION[:#]([0-9a-fA-F-]{10,})/)
    if (simpleMatch?.[1]) return simpleMatch[1]


    // 3) se è solo l'UUID, lo accettiamo
    if (/^[0-9a-fA-F-]{10,}$/.test(raw.trim())) return raw.trim()


    return null
  }


  const handleQrDetected = async (rawData: string) => {
    const reservationId = parseReservationId(rawData)


    if (!reservationId) {
      setScanState('error')
      setErrorMessage('QR non valido. Nessun ID prenotazione trovato.')
      stopCamera()
      return
    }


    stopCamera()
    setScanState('success')
    setIsUpdating(true)
    setErrorMessage(null)


    try {
      // 1) prendo i dati della prenotazione
      const { data, error } = await supabase
        .from('reservations')
        .select(
          'id, name, time, area, table_number, status, check_in_at'
        )
        .eq('id', reservationId)
        .single()


      if (error || !data) {
        console.error(error)
        setErrorMessage('Prenotazione non trovata.')
        setScanState('error')
        return
      }


      // 2) se non ha ancora check_in_at => settiamo check-in adesso
      const nowIso = new Date().toISOString()
      const needsCheckIn = !data.check_in_at


      const { reservation: updated, error: updError } = await updateReservationStatus(
        reservationId,
        {
          status: 'completed',
          check_in_at: needsCheckIn ? nowIso : data.check_in_at,
        }
      )


      if (updError) {
        console.error(updError)
        setErrorMessage('Errore nel registrare il check-in.')
        setScanState('error')
        return
      }


      setReservation(updated || data)
    } catch (err) {
      console.error(err)
      setErrorMessage('Errore imprevisto durante la lettura del QR.')
      setScanState('error')
    } finally {
      setIsUpdating(false)
    }
  }


  const handleCheckout = async () => {
    if (!reservation?.id) return
    setIsUpdating(true)
    setErrorMessage(null)


    try {
      const nowIso = new Date().toISOString()
      const { reservation: updated, error } = await updateReservationStatus(
        reservation.id,
        {
          status: 'completed',
          check_out_at: nowIso,
        }
      )


      if (error) {
        console.error(error)
        setErrorMessage('Errore nel registrare il check-out.')
        return
      }


      setReservation(updated || reservation)
    } catch (err) {
      console.error(err)
      setErrorMessage('Errore imprevisto durante il check-out.')
    } finally {
      setIsUpdating(false)
    }
  }


  const handleReset = () => {
    setReservation(null)
    setErrorMessage(null)
    setElapsedSeconds(0)
    setOverstay(false)
    setScanState('idle')
  }


  const formatDuration = (seconds: number) => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    return [h, m, s]
      .map((v) => String(v).padStart(2, '0'))
      .join(':')
  }


  return (
    <div className="max-w-3xl mx-auto mt-8 rounded-2xl border border-white/10 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 shadow-2xl">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight">
            Check-in QR Code
          </h2>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            Inquadra il QR della prenotazione per registrare l&apos;arrivo e
            monitorare la permanenza al tavolo.
          </p>
        </div>


        <button
          type="button"
          onClick={scanState === 'scanning' ? stopCamera : startCamera}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold shadow-lg shadow-cyan-500/30 transition-all
          bg-cyan-500 hover:bg-cyan-400 text-slate-900"
        >
          <Camera className="w-4 h-4" />
          {scanState === 'scanning' ? 'Ferma scanner' : 'Avvia scanner'}
        </button>
      </div>


      {/* PREVIEW CAMERA */}
      <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60 aspect-video flex items-center justify-center">
          <video
            ref={videoRef}
            className="w-full h-full object-cover rounded-2xl"
            playsInline
            muted
          />
          <canvas ref={canvasRef} className="hidden" />


          {scanState !== 'scanning' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/80 backdrop-blur-md">
              <Camera className="w-10 h-10 text-cyan-400" />
              <p className="text-sm text-slate-300 text-center px-4">
                {scanState === 'idle' &&
                  'Premi "Avvia scanner" e inquadra il QR della prenotazione.'}
                {scanState === 'success' &&
                  'QR letto correttamente. Puoi effettuare il check-out o resettare.'}
                {scanState === 'error' && (errorMessage || 'Errore nella scansione.')}
              </p>
              {scanState === 'success' && (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-900 hover:bg-white"
                >
                  <RefreshCw className="w-3 h-3" />
                  Nuova scansione
                </button>
              )}
            </div>
          )}
        </div>


        {/* INFO PRENOTAZIONE + TIMER */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                {scanState === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                ) : scanState === 'error' ? (
                  <XCircle className="w-5 h-5 text-red-400" />
                ) : (
                  <Camera className="w-5 h-5 text-slate-400" />
                )}
                <span className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Stato Scanner
                </span>
              </div>
              <span
                className={`text-xs font-semibold px-3 py-1 rounded-full ${
                  scanState === 'scanning'
                    ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/40'
                    : scanState === 'success'
                    ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/40'
                    : scanState === 'error'
                    ? 'bg-red-500/10 text-red-300 border border-red-500/40'
                    : 'bg-slate-700/40 text-slate-300 border border-slate-500/40'
                }`}
              >
                {scanState === 'idle' && 'In attesa'}
                {scanState === 'scanning' && 'Scansione in corso…'}
                {scanState === 'success' && 'QR valido'}
                {scanState === 'error' && 'Errore'}
              </span>
            </div>


            {reservation ? (
              <div className="space-y-2 text-sm">
                <p className="text-slate-300 font-semibold">
                  {reservation.name || 'Cliente'}{' '}
                  <span className="text-xs text-slate-500 ml-1">
                    #{reservation.id.slice(0, 8)}
                  </span>
                </p>
                <p className="text-slate-400">
                  Orario prenotazione:{' '}
                  <span className="font-medium text-slate-200">
                    {reservation.time || '--:--'}
                  </span>
                </p>
                <p className="text-slate-400">
                  Area:{' '}
                  <span className="font-medium text-slate-200">
                    {reservation.area || '—'}
                  </span>{' '}
                  · Tavolo:{' '}
                  <span className="font-medium text-slate-200">
                    {reservation.table_number || '—'}
                  </span>
                </p>
                <p className="text-slate-400">
                  Stato:{' '}
                  <span className="font-medium text-emerald-300">
                    {reservation.status || 'completed'}
                  </span>
                </p>
                {reservation.check_in_at && (
                  <p className="text-xs text-slate-500">
                    Check-in registrato:{' '}
                    {new Date(reservation.check_in_at).toLocaleTimeString('it-IT', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                Nessuna prenotazione letta. Scansiona un QR per vedere i dettagli
                del cliente e registrare il check-in.
              </p>
            )}
          </div>


          {/* TIMER PERMANENZA */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 flex items-center justify-between gap-3">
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


          {/* AZIONI */}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold border border-slate-600/70 bg-slate-800/60 text-slate-100 hover:bg-slate-700/80 transition-all"
            >
              <RefreshCw className="w-3 h-3" />
              Reset
            </button>


            <button
              type="button"
              disabled={!reservation || isUpdating}
              onClick={handleCheckout}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 transition-all"
            >
              <CheckCircle2 className="w-3 h-3" />
              Segna Check-out
            </button>
          </div>


          {errorMessage && (
            <p className="text-xs text-red-400 border border-red-500/40 bg-red-500/5 rounded-xl px-3 py-2">
              {errorMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}