import { createHash, createHmac, randomBytes } from "node:crypto";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function createActivationToken() {
  return randomBytes(32).toString("base64url");
}

export function isActivationToken(value) {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

export function hashActivationToken(token) {
  if (!isActivationToken(token)) throw new TypeError("Token undangan tidak valid.");
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function clientIpFromHeaders(headers) {
  const direct = headers.get("x-real-ip") || headers.get("x-vercel-forwarded-for");
  const forwarded = headers.get("x-forwarded-for");
  const candidate = direct || (forwarded ? forwarded.split(",")[0] : "");
  const normalized = String(candidate ?? "").trim();
  return normalized || "unknown";
}

export function rateLimitFingerprint(ipAddress, pepper) {
  if (!pepper || typeof pepper !== "string") throw new TypeError("Server pepper tidak tersedia.");
  const normalizedIp = String(ipAddress ?? "unknown").trim().toLowerCase() || "unknown";
  return createHmac("sha256", pepper).update(`activation-ip:${normalizedIp}`, "utf8").digest("hex");
}

export function safeUsernameBase(value) {
  const candidate = String(value ?? "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 30);
  return candidate.length >= 3 ? candidate : "siswa";
}
