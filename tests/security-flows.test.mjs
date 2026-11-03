import test from "node:test";
import assert from "node:assert/strict";
import {
  createActivationToken,
  hashActivationToken,
  isActivationToken,
  clientIpFromHeaders,
  rateLimitFingerprint,
  safeUsernameBase,
} from "../src/lib/server/activation-security.mjs";
import {
  passwordRecoveryRedirect,
  requestPasswordRecovery,
} from "../src/lib/auth/password-recovery.mjs";

 test("activation invitation is random, URL-safe, and only hashed for storage", () => {
  const first = createActivationToken();
  const second = createActivationToken();
  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
  assert.equal(isActivationToken(first), true);
  assert.equal(isActivationToken("short"), false);
  const hash = hashActivationToken(first);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, first);
  assert.throws(() => hashActivationToken("not-a-token"));
});

test("rate-limit keys are stable per IP, opaque, and peppered", () => {
  const one = rateLimitFingerprint("203.0.113.10", "test-only-pepper");
  assert.equal(one, rateLimitFingerprint("203.0.113.10", "test-only-pepper"));
  assert.notEqual(one, rateLimitFingerprint("203.0.113.11", "test-only-pepper"));
  assert.notEqual(one, rateLimitFingerprint("203.0.113.10", "other-pepper"));
  assert.match(one, /^[0-9a-f]{64}$/);
  assert.throws(() => rateLimitFingerprint("203.0.113.10", ""));
});

test("trusted forwarding headers yield one normalized client address", () => {
  const headers = new Headers({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" });
  assert.equal(clientIpFromHeaders(headers), "203.0.113.10");
  assert.equal(clientIpFromHeaders(new Headers({ "x-real-ip": "198.51.100.7" })), "198.51.100.7");
  assert.equal(clientIpFromHeaders(new Headers()), "unknown");
});

test("activation username base is sanitized and has a safe fallback", () => {
  assert.equal(safeUsernameBase("Budi.Santoso-1"), "budi.santoso-1");
  assert.equal(safeUsernameBase("á"), "siswa");
});

test("password recovery redirects only through the local auth callback", () => {
  assert.equal(passwordRecoveryRedirect("https://library.example/path"), "https://library.example/auth/callback?next=password-reset");
  assert.equal(passwordRecoveryRedirect("http://localhost:3000"), "http://localhost:3000/auth/callback?next=password-reset");
});

test("password recovery sends the entered address and redirect URI to Supabase Auth", async () => {
  let captured;
  const auth = {
    async resetPasswordForEmail(email, options) {
      captured = { email, options };
      return { data: {}, error: null };
    },
  };
  const result = await requestPasswordRecovery(auth, " reader@example.test ", "https://library.example");
  assert.equal(result.error, null);
  assert.deepEqual(captured, {
    email: "reader@example.test",
    options: { redirectTo: "https://library.example/auth/callback?next=password-reset" },
  });
});
