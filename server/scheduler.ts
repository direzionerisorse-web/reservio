import cron from "node-cron";

let started = false;

export function startAnalyticsScheduler() {
  if (started) return;
  started = true;

  console.log("⏳ Scheduler ANALYTICS avviato…");

  // 🔥 Esegue ogni notte alle 03:00
  cron.schedule("0 3 * * *", async () => {
    console.log("⏰ [03:00] Avvio generazione storico…");

    try {
      await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/run-analytics`, {
        method: "POST",
      });

      console.log("✅ Storico generato");
    } catch (err) {
      console.error("❌ Errore scheduler:", err);
    }
  });
}
