#!/usr/bin/env node
/* global console, process */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const args = new Set(process.argv.slice(2));
const explicitFileArg = process.argv.find((arg) => arg.startsWith("--file="));
const envFile = explicitFileArg
  ? explicitFileArg.slice("--file=".length)
  : ".env.local";
const envPath = resolve(process.cwd(), envFile);

function parseEnvFile(filePath) {
  if (!existsSync(filePath)) return {};

  const parsed = {};
  const raw = readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;

    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    parsed[match[1]] = value;
  }
  return parsed;
}

function present(env, names) {
  return names.some((name) => String(env[name] || "").trim().length > 0);
}

function declared(env, names) {
  return names.some((name) => Object.prototype.hasOwnProperty.call(env, name));
}

function value(env, names) {
  for (const name of names) {
    const found = String(env[name] || "").trim();
    if (found) return found;
  }
  return "";
}

const fileEnv = parseEnvFile(envPath);
const env = { ...fileEnv };
for (const [key, rawValue] of Object.entries(process.env)) {
  const value = String(rawValue || "").trim();
  if (value) env[key] = rawValue;
}

const checks = [
  {
    label: "App pubblica",
    ok: present(env, ["APP_BASE_URL", "NEXT_PUBLIC_APP_URL", "SITE_URL", "NEXT_PUBLIC_SITE_URL"]),
    detail: value(env, ["APP_BASE_URL", "NEXT_PUBLIC_APP_URL", "SITE_URL", "NEXT_PUBLIC_SITE_URL"]) || "manca origine app",
    required: true,
  },
  {
    label: "Secret runner",
    ok: present(env, ["SCHEDULED_ACTIONS_SECRET", "CRON_SECRET"]),
    detail: present(env, ["SCHEDULED_ACTIONS_SECRET"])
      ? "SCHEDULED_ACTIONS_SECRET presente"
      : present(env, ["CRON_SECRET"])
        ? "fallback CRON_SECRET presente"
        : "manca SCHEDULED_ACTIONS_SECRET o CRON_SECRET",
    required: true,
  },
  {
    label: "QStash delayed delivery",
    ok:
      present(env, ["QSTASH_TOKEN", "UPSTASH_QSTASH_TOKEN"]) ||
      (declared(env, ["QSTASH_TOKEN", "UPSTASH_QSTASH_TOKEN"]) &&
        declared(env, ["QSTASH_URL"])),
    detail: present(env, ["QSTASH_TOKEN"])
      ? "QSTASH_TOKEN presente"
      : present(env, ["UPSTASH_QSTASH_TOKEN"])
        ? "UPSTASH_QSTASH_TOKEN presente"
        : declared(env, ["QSTASH_TOKEN", "UPSTASH_QSTASH_TOKEN"]) && declared(env, ["QSTASH_URL"])
          ? "presente come env sensibile Vercel; il valore non viene scritto in .env.local"
          : "manca token QStash",
    required: true,
  },
  {
    label: "Bot Telegram",
    ok: present(env, ["TELEGRAM_BOT_TOKEN", "BOTFATHER_TOKEN"]),
    detail: present(env, ["TELEGRAM_BOT_TOKEN"])
      ? "TELEGRAM_BOT_TOKEN presente"
      : present(env, ["BOTFATHER_TOKEN"])
        ? "fallback BOTFATHER_TOKEN presente"
        : "manca bot token Telegram",
    required: true,
  },
  {
    label: "Chat Telegram fallback",
    ok: present(env, ["TELEGRAM_CHAT_ID", "BOTFATHER_CHAT_ID"]),
    detail: present(env, ["TELEGRAM_CHAT_ID", "BOTFATHER_CHAT_ID"])
      ? "fallback env presente; il tenant DB resta prioritario"
      : "manca fallback env; ok se il tenant ha chat id in WePAX",
    required: false,
  },
];

console.log(`Reminder delivery env check (${envFile})`);
console.log("");

let requiredOk = true;
for (const check of checks) {
  const marker = check.ok ? "OK" : check.required ? "MISSING" : "WARN";
  if (check.required && !check.ok) requiredOk = false;
  console.log(`[${marker}] ${check.label}: ${check.detail}`);
}

console.log("");
if (requiredOk) {
  console.log("Base pronta: Nora puo agganciare QStash e Telegram se il tenant ha un chat id valido.");
  process.exit(0);
}

console.log("Base incompleta: il promemoria resta interno finche mancano le variabili obbligatorie.");
if (!args.has("--soft")) {
  process.exit(1);
}
