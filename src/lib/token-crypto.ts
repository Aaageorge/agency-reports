import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

// AES-256-GCM token encryption. TOKEN_ENCRYPTION_KEY must be 64 hex chars (32 bytes).
// Stored format: "iv:tag:cipher" — each part base64-encoded.

function getKey(): Buffer {
  const hex = process.env.TOKEN_ENCRYPTION_KEY;
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("TOKEN_ENCRYPTION_KEY must be 64 hex characters (32 bytes)");
  }
  return Buffer.from(hex, "hex");
}

export function encryptToken(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, ct].map((b) => b.toString("base64")).join(":");
}

export function decryptToken(stored: string): string {
  try {
    const [ivB64, tagB64, ctB64] = stored.split(":");
    if (!ivB64 || !tagB64 || !ctB64) throw new Error("bad format");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      getKey(),
      Buffer.from(ivB64, "base64")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(ctB64, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error("TOKEN_DECRYPT");
  }
}
