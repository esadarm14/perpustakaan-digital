import { test } from "node:test";
import assert from "node:assert/strict";

// Salinan pola dari src/lib/member-code.ts (tes berjalan tanpa TypeScript).
const MEMBER_CODE_RE = /^(AG-\d{4}|\d{4,20})$/;

test("kode anggota menerima NISN siswa dan AG-xxxx guru", () => {
  assert.ok(MEMBER_CODE_RE.test("3205497026"));
  assert.ok(MEMBER_CODE_RE.test("0163235809"));
  assert.ok(MEMBER_CODE_RE.test("AG-9001"));
});

test("kode anggota menolak format lain", () => {
  for (const bad of ["", "AG-1", "ag-0001x", "BK-0001", "12a45", "123", "1".repeat(21)]) {
    assert.equal(MEMBER_CODE_RE.test(bad), false, bad);
  }
});
