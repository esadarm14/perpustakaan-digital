import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  DEFAULT_STUDENT_PASSWORD,
  isValidNisn,
  loginRateLimitFingerprint,
  normalizeNisn,
  studentLoginEmail,
} from "../src/lib/server/nisn-login.mjs";

test("default student password is the school's agreed initial password", () => {
  assert.equal(DEFAULT_STUDENT_PASSWORD, "12345678");
  assert.ok(DEFAULT_STUDENT_PASSWORD.length >= 8, "Supabase and the change-password form need 8+ characters");
});

test("NISN input is normalized from common typing variations", () => {
  assert.equal(normalizeNisn(" 0123456789 "), "0123456789");
  assert.equal(normalizeNisn("0123 456 789"), "0123456789");
  assert.equal(normalizeNisn("0123-456.789"), "0123456789");
  assert.equal(normalizeNisn(undefined), "");
});

test("NISN keeps leading zeros and accepts digits only", () => {
  assert.equal(isValidNisn("0098765432"), true);
  assert.equal(isValidNisn("12a4567890"), false);
  assert.equal(isValidNisn(""), false);
  assert.equal(isValidNisn("123"), false);
  assert.equal(isValidNisn("' or 1=1 --"), false);
  assert.equal(isValidNisn(1234567890), false);
});

test("student login email is internal, stable per profile, and rejects bad ids", () => {
  const id = "3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b";
  assert.equal(studentLoginEmail(id), `siswa-${id}@login.perpustakaan.local`);
  assert.equal(studentLoginEmail(id.toUpperCase()), studentLoginEmail(id));
  assert.throws(() => studentLoginEmail("../../etc"));
  assert.throws(() => studentLoginEmail(""));
});

test("login rate-limit key is peppered and separate from activation keys", () => {
  const a = loginRateLimitFingerprint("203.0.113.10", "pepper", createHmac);
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(a, loginRateLimitFingerprint(" 203.0.113.10 ", "pepper", createHmac));
  assert.notEqual(a, loginRateLimitFingerprint("203.0.113.11", "pepper", createHmac));
  assert.notEqual(a, loginRateLimitFingerprint("203.0.113.10", "other", createHmac));
  assert.throws(() => loginRateLimitFingerprint("203.0.113.10", "", createHmac));
});
