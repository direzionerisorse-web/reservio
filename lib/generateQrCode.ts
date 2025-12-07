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
    // 1️⃣ PAYLOAD COMPLETO PER CHECK-IN PREMIUM
    const qrPayload = JSON.stringify({
      reservation_id: id,
      name: nome,
      date: data,
      time: ora,
      pax,
      table_number,
    });

    // 2️⃣ GENERA PNG HD
    const pngBuffer = await QRCode.toBuffer(qrPayload, {
      width: 512,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    });

    // 3️⃣ FILE NAME UNIVOCO
    const fileName = `qr_${id}.png`;

    // 4️⃣ UPLOAD SU STORAGE
    const { error: uploadErr } = await supabase.storage
      .from("qrcodes")
      .upload(fileName, pngBuffer, {
        contentType: "image/png",
        upsert: true,
      });

    if (uploadErr) {
      console.error("Errore upload QR:", uploadErr);
      return null;
    }

    // 5️⃣ URL PUBBLICO
    const { data: urlData } = supabase.storage
      .from("qrcodes")
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (error) {
    console.error("QR GENERATOR ERROR:", error);
    return null;
  }
}
