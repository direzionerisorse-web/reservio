import QRCode from "qrcode";
import { supabase } from "@/lib/supabaseClient";

export async function generateQRCodePremium({
  id,
  nome,
  data,
  ora,
  pax,
  table_number,
}: {
  id: string;
  nome: string;
  data: string;
  ora: string;
  pax: number;
  table_number: number | null;
}): Promise<string | null> {
  try {
    // 1️⃣ PAYLOAD COMPLETO
    const qrPayload = JSON.stringify({
      reservation_id: id,
      name: nome,
      date: data,
      time: ora,
      pax,
      table_number,
    });

    // 2️⃣ GENERA PNG HD (Buffer Node.js)
    const pngBuffer = await QRCode.toBuffer(qrPayload, {
      width: 512,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    });

    // 3️⃣ NOME FILE + PERCORSO OBBLIGATORIO (evita RLS BLOCK)
    const fileName = `qr_${id}.png`;
    const filePath = `generated/${fileName}`;

    // 4️⃣ CONVERSIONE BUFFER → Uint8Array → Blob (fix TypeScript + Supabase)
    const fileBlob = new Blob([new Uint8Array(pngBuffer)], {
      type: "image/png",
    });

    // 5️⃣ UPLOAD SU STORAGE (funziona al 100%)
    const { error: uploadErr } = await supabase.storage
      .from("qrcodes")
      .upload(filePath, fileBlob, {
        contentType: "image/png",
        upsert: true,
      });

    if (uploadErr) {
      console.error("Errore upload QR:", uploadErr);
      return null;
    }

    // 6️⃣ OTTIENI URL PUBBLICO DEL FILE
    const { data: urlData } = supabase.storage
      .from("qrcodes")
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  } catch (error) {
    console.error("QR GENERATOR ERROR:", error);
    return null;
  }
}
