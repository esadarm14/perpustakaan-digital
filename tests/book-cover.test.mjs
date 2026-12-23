import test from "node:test";
import assert from "node:assert/strict";
import {
  COVER_BUCKET,
  MAX_COVER_BYTES,
  coverObjectPath,
  coverPathFromPublicUrl,
  detectImageType,
  isAllowedCoverSource,
} from "../src/lib/server/book-cover.mjs";

const pad = (head) => Uint8Array.from([...head, ...new Array(16).fill(0)]);

test("cover type comes from file content, not the file name", () => {
  assert.equal(detectImageType(pad([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(detectImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  const webp = new Uint8Array(16); webp.set([82, 73, 70, 70], 0); webp.set([87, 69, 66, 80], 8);
  assert.equal(detectImageType(webp), "image/webp");
  assert.equal(detectImageType(pad([0x47, 0x49, 0x46, 0x38])), null, "GIF is not accepted");
  assert.equal(detectImageType(new TextEncoder().encode("<svg onload=alert(1)></svg>")), null, "SVG is not accepted");
  assert.equal(detectImageType(new Uint8Array(3)), null);
  assert.equal(detectImageType(null), null);
});

test("covers are limited to 2 MB", () => {
  assert.equal(MAX_COVER_BYTES, 2 * 1024 * 1024);
});

test("server only downloads catalog covers from known https hosts", () => {
  assert.equal(isAllowedCoverSource("https://covers.openlibrary.org/b/isbn/9786020324784-L.jpg?default=false"), true);
  assert.equal(isAllowedCoverSource("https://ia800100.us.archive.org/view_archive.php?archive=x"), true);
  assert.equal(isAllowedCoverSource("https://books.google.com/books/content?id=abc&printsec=frontcover&img=1"), true);
  assert.equal(isAllowedCoverSource("http://covers.openlibrary.org/b/isbn/1-L.jpg"), false, "plain http");
  assert.equal(isAllowedCoverSource("https://evil.example/cover.jpg"), false);
  assert.equal(isAllowedCoverSource("https://archive.org.evil.example/x.jpg"), false);
  assert.equal(isAllowedCoverSource("https://169.254.169.254/latest/meta-data"), false);
  assert.equal(isAllowedCoverSource("https://user:pw@covers.openlibrary.org/x.jpg"), false);
  assert.equal(isAllowedCoverSource("https://covers.openlibrary.org:8443/x.jpg"), false);
  assert.equal(isAllowedCoverSource("not a url"), false);
});

test("object paths are per school and per book, and unique per upload", () => {
  const school = "11111111-2222-4333-8444-555555555555";
  const book = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  assert.equal(coverObjectPath(school, book, "image/jpeg", 42), `${school}/${book}/42.jpg`);
  assert.equal(coverObjectPath(school, book, "image/webp", 42), `${school}/${book}/42.webp`);
  assert.equal(coverObjectPath(school, "../../" + book, "image/png", 1), `${school}/${book}/1.png`);
  assert.throws(() => coverObjectPath("", book, "image/jpeg"));
});

test("old cover path is recovered only for the same school's bucket", () => {
  const school = "11111111-2222-4333-8444-555555555555";
  const base = `https://proj.supabase.co/storage/v1/object/public/${COVER_BUCKET}/`;
  assert.equal(coverPathFromPublicUrl(`${base}${school}/b/1.jpg`, school), `${school}/b/1.jpg`);
  assert.equal(coverPathFromPublicUrl(`${base}other-school/b/1.jpg`, school), null);
  assert.equal(coverPathFromPublicUrl(`${base}${school}/../other/1.jpg`, school), null);
  assert.equal(coverPathFromPublicUrl("https://covers.openlibrary.org/b/1.jpg", school), null);
  assert.equal(coverPathFromPublicUrl(null, school), null);
});
