"use client";

// Lightweight device fingerprint — no external dependency.
// Collects stable-ish browser signals, hashes them with SHA-256.

export interface DeviceFingerprint {
  hash: string;
  info: Record<string, unknown>;
}

function canvasHash(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 200;
    canvas.height = 50;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.textBaseline = "top";
    ctx.font = "14px Arial";
    ctx.fillStyle = "#f60";
    ctx.fillRect(0, 0, 100, 30);
    ctx.fillStyle = "#069";
    ctx.fillText("AgencyReports!", 2, 2);
    return canvas.toDataURL().slice(-64);
  } catch {
    return "";
  }
}

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function getDeviceFingerprint(): Promise<DeviceFingerprint> {
  const nav = navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number };
  const info: Record<string, unknown> = {
    userAgent: nav.userAgent,
    language: nav.language,
    languages: nav.languages?.join(","),
    platform: nav.platform,
    screen: `${screen.width}x${screen.height}x${screen.colorDepth}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    hardwareConcurrency: nav.hardwareConcurrency ?? null,
    deviceMemory: nav.deviceMemory ?? null,
    touchSupport: "ontouchstart" in window,
    cookieEnabled: nav.cookieEnabled,
    canvas: canvasHash(),
  };
  const hash = await sha256(JSON.stringify(info));
  return { hash, info };
}
