"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

const NORA_MOBILE_PROMPT_STORAGE_KEY = "wepax:nora-mobile-prompt-handoff";
const NORA_MOBILE_PROMPT_TTL_MS = 10 * 60 * 1000;

type NoraMobilePromptPayload = {
  id: string;
  prompt: string;
  createdAt: number;
  source?: string;
};

function generatePromptId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function cleanPrompt(prompt: string) {
  return String(prompt || "").replace(/\s+/g, " ").trim().slice(0, 1200);
}

export function storeNoraMobilePrompt(prompt: string, source?: string) {
  const clean = cleanPrompt(prompt);
  if (!clean || typeof window === "undefined") return "/admin/mobile/nora";

  const payload: NoraMobilePromptPayload = {
    id: generatePromptId(),
    prompt: clean,
    createdAt: Date.now(),
  };
  if (source) payload.source = source;

  try {
    window.sessionStorage.setItem(
      NORA_MOBILE_PROMPT_STORAGE_KEY,
      JSON.stringify(payload),
    );
  } catch {
    return "/admin/mobile/nora";
  }

  return `/admin/mobile/nora?handoff=${encodeURIComponent(payload.id)}`;
}

export function readNoraMobilePromptHandoff(expectedId?: string | null) {
  if (typeof window === "undefined") return "";

  try {
    const raw = window.sessionStorage.getItem(NORA_MOBILE_PROMPT_STORAGE_KEY);
    if (!raw) return "";

    const payload = JSON.parse(raw) as Partial<NoraMobilePromptPayload>;
    const prompt = cleanPrompt(String(payload.prompt || ""));
    const id = String(payload.id || "");
    const createdAt = Number(payload.createdAt || 0);
    const expired = !createdAt || Date.now() - createdAt > NORA_MOBILE_PROMPT_TTL_MS;

    if (expired || !prompt) {
      window.sessionStorage.removeItem(NORA_MOBILE_PROMPT_STORAGE_KEY);
      return "";
    }

    if (expectedId && id !== expectedId) return "";

    window.sessionStorage.removeItem(NORA_MOBILE_PROMPT_STORAGE_KEY);
    return prompt;
  } catch {
    return "";
  }
}

type NoraMobilePromptLinkProps = {
  prompt: string;
  source?: string;
  className?: string;
  children: ReactNode;
};

export function NoraMobilePromptLink({
  prompt,
  source,
  className,
  children,
}: NoraMobilePromptLinkProps) {
  const router = useRouter();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    router.push(storeNoraMobilePrompt(prompt, source));
  };

  return (
    <Link href="/admin/mobile/nora" onClick={handleClick} className={className}>
      {children}
    </Link>
  );
}
