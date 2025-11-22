'use client'

import { useRestaurantStore } from '@/lib/store'
import { t } from '@/lib/locales'
import { updateReservationStatus } from '@/lib/supabase'
import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import toast from 'react-hot-toast'

export default function QRScanner() {
  const { language, updateReservation } = useRestaurantStore()
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [scanning, setScanning] = useState(false)
  const [scanned, setScanned] = useState<any>(null)

  useEffect(() => {
    if (!scanning) return

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        })
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          setTimeout(() => scanQRCode(), 100)
        }
      } catch (error) {
        toast.error('Camera access denied')
        setScanning(false)
      }
    }

    startCamera()

    return () => {
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream)
          .getTracks()
          .forEach(track => track.stop())
      }
    }
  }, [scanning])

  const scanQRCode = () => {
    if (!videoRef.current || !canvasRef.current) return

    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    
    if (!ctx) {
      console.error('Canvas context not available')
      return
    }
    
    const scan = () => {
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(imageData.data, imageData.width, imageData.height)
        
        if (code) {
          setScanned(code.data)
          setScanning(false)
          handleQRData(code.data)
          return
        }
      }
      
      requestAnimationFrame(scan)
    }

    scan()
  }

  const handleQRData = async (qrData: string) => {
    try {
      const reservationId = qrData.split('|')[0]
      
      await updateReservationStatus(reservationId, 'checkedin')
      updateReservation(reservationId, { status: 'checkedin' })
      
      toast.success(t(language, 'checkin.welcome'))
    } catch (error) {
      toast.error('Invalid QR code')
      console.error(error)
    }
  }

  return (
    <div className="max-w-md mx-auto bg-white rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-bold mb-6 text-slate-900">
        {t(language, 'checkin.title')}
      </h2>

      {!scanning ? (
        <button
          onClick={() => setScanning(true)}
          className="w-full bg-teal-500 hover:bg-teal-600 text-white font-bold py-3 px-4 rounded-lg transition-colors"
        >
          {t(language, 'checkin.scanQR')}
        </button>
      ) : (
        <div className="space-y-4">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="w-full rounded-lg border-2 border-teal-500"
          />
          <canvas ref={canvasRef} className="hidden" />
          
          <button
            onClick={() => setScanning(false)}
            className="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-lg"
          >
            {t(language, 'reservation.cancel')}
          </button>
        </div>
      )}

      {scanned && (
        <div className="mt-4 p-4 bg-teal-50 rounded-lg border border-teal-200">
          <p className="text-sm text-teal-900">
            {t(language, 'checkin.youAreCheckedIn')}
          </p>
          <p className="text-lg font-bold text-teal-700 mt-2">{scanned}</p>
        </div>
      )}
    </div>
  )
}
