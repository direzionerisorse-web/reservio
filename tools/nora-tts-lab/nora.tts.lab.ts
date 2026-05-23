import { NoraTTSBridge } from "./nora.tts.bridge";

async function main(): Promise<void> {
  const command = process.argv[2] || "health";
  const text =
    process.argv.slice(3).join(" ") ||
    "Nora prepara il briefing per le ore 20:30, controlla HACCP e QR check-in.";

  const bridge = new NoraTTSBridge();

  if (command === "health") {
    const result = await bridge.healthCheck();
    console.log(JSON.stringify(result, null, 2));
    process.exit(result.ok ? 0 : 1);
  }

  if (command === "speak") {
    const result = await bridge.speak(text);
    console.log(JSON.stringify(result, null, 2));
    process.exit(result.ok ? 0 : 1);
  }

  console.error(`Comando non riconosciuto: ${command}`);
  console.error("Comandi disponibili: health, speak");
  process.exit(1);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});