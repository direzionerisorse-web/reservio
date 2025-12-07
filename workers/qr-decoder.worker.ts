// workers/qr-decoder.worker.ts
/// <reference lib="webworker" />

import jsQR from 'jsqr';

self.onmessage = (event: MessageEvent) => {
  const { type, width, height, data } = event.data || {};
  if (type !== 'frame' || !width || !height || !data) return;

  try {
    const bytes = new Uint8ClampedArray(data);
    const code = jsQR(bytes, width, height);

    if (code && code.data) {
      (self as any).postMessage({
        type: 'qr',
        data: code.data,
      });
    }
  } catch (err) {
    // se qualcosa va storto, ignora il frame
    console.error('QR Worker error:', err);
  }
};
