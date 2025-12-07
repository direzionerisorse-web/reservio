import QRCode from "qrcode";
import { supabase } from "@/lib/supabaseClient";

export async function generateQRCodePremium({
  id
}: {
  id: string;
}): Promise<string | null> {
  try {
    // 1️⃣ PAYLOAD BASE: solo ciò che serve allo scanner
    const qrPayload = JSON.stringify({
      reservation_id: id
    });

    // 2️⃣ genera PNG
    const pngBuffer = await QRCode.toBuffer(qrPayload, {
      width: 512,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#ffffff"
      }
    });

    // 3️⃣ nome file
    const fileName = `qr_${id}.png`;

    // 4️⃣ upload in Supabase Storage
    const { error: uploadErr } = await supabase.storage
      .from("qrcodes")
      .upload(fileName, pngBuffer, {
        contentType: "image/png",
        upsert: true
      });

    if (uploadErr) {
      console.error("Errore upload QR:", uploadErr);
      return null;
    }

    // 5️⃣ prendi URL pubblico
    const { data: urlData } = supabase.storage
      .from("qrcodes")
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (error) {
    console.error("QR GENERATOR ERROR:", error);
    return null;
  }
}
