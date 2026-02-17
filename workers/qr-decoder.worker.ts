// workers/qr-decoder.worker.ts
/// <reference lib="webworker" />

import jsQR from "jsqr";

type FrameMsg = {
  type: "frame";
  width: number;
  height: number;
  data: ArrayBuffer;
};

let lastQr: string | null = null;
let lastQrTs = 0;

self.onmessage = (event: MessageEvent<FrameMsg>) => {
  const msg = event.data;
  if (!msg || msg.type !== "frame") return;

  const { width, height, data } = msg;
  if (!width || !height || !data) return;

  try {
    // RGBA: width * height * 4
    const expectedMin = width * height * 4;
    if (data.byteLength < expectedMin) return;

    const bytes = new Uint8ClampedArray(data);

    const code = jsQR(bytes, width, height, {
      inversionAttempts: "attemptBoth",
    });

    const now = Date.now();
    if (code?.data) {
      // evita spam dello stesso QR ogni frame
      if (code.data === lastQr && now - lastQrTs < 1200) return;

      lastQr = code.data;
      lastQrTs = now;
      (self as any).postMessage({ type: "qr", data: code.data });
    }
  } catch {
    // fail-silent: non intasare console su ogni frame
  }
};
