import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";

const databaseUrl = process.env.TEST_DATABASE_URL;
const allowedHosts = new Set(["localhost", "127.0.0.1", "::1"]);
const enabled = Boolean(databaseUrl);

async function applyMigrations(pool) {
  const parsed = new URL(databaseUrl);
  if (!allowedHosts.has(parsed.hostname) || parsed.pathname !== "/perpustakaan_test") {
    throw new Error("TEST_DATABASE_URL hanya boleh menunjuk ke database lokal bernama perpustakaan_test; produksi ditolak.");
  }

  for (const role of ["anon", "authenticated", "service_role"]) {
    const found = await pool.query("select 1 from pg_roles where rolname = $1", [role]);
    if (found.rowCount === 0) {
      const attributes = role === "service_role" ? "NOLOGIN BYPASSRLS" : "NOLOGIN";
      await pool.query(`create role ${role} ${attributes}`);
    }
  }
  await pool.query("alter role service_role bypassrls");
  await pool.query("drop schema if exists public cascade; create schema public; grant all on schema public to postgres; grant all on schema public to public");
  await pool.query("create schema if not exists auth; grant usage on schema auth to anon, authenticated, service_role");
  await pool.query(`create or replace function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$`);

  const migrationNames = [
    "001_init.sql",
    "003_username.sql",
    "004_member_details.sql",
    "005_card_validity.sql",
    "005b_backfill_card_validity.sql",
    "006_harden_rls.sql",
    "007_activity_presence.sql",
    "008_activation_and_circulation.sql",
    "009_lock_down_loan_writes.sql",
  ];
  for (const name of migrationNames) {
    const sql = await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8");
    await pool.query(sql);
  }
  const invariantSql = await readFile(new URL("../supabase/tests/009_security_and_rpc.test.sql", import.meta.url), "utf8");
  await pool.query(invariantSql);
}

async function createSchoolWithActor(pool, suffix) {
  const schoolId = randomUUID();
  const actorId = randomUUID();
  await pool.query("insert into public.schools (id,name) values ($1,$2)", [schoolId, `Fixture ${suffix}`]);
  await pool.query(
    "insert into public.profiles (id,school_id,role,member_code,full_name,class_name) values ($1,$2,'admin','AG-0001',$3,'')",
    [actorId, schoolId, `Admin Test ${suffix}`],
  );
  return { schoolId, actorId };
}

async function addMember(pool, schoolId, sequence, suffix) {
  const id = randomUUID();
  await pool.query(
    "insert into public.profiles (id,school_id,role,member_code,full_name,class_name,nisn) values ($1,$2,'member',$3,$4,'VI',$5)",
    [id, schoolId, `AG-${String(sequence).padStart(4, "0")}`, `Siswa ${suffix} ${sequence}`, `NISN-${suffix}-${sequence}`],
  );
  return id;
}

async function addBook(pool, schoolId, sequence, copies) {
  const id = randomUUID();
  await pool.query(
    "insert into public.books (id,school_id,code,title,author,copies,available) values ($1,$2,$3,$4,'Test Author',$5,$5)",
    [id, schoolId, `BK-${String(sequence).padStart(4, "0")}`, `Buku Fixture ${sequence}`, copies],
  );
  return id;
}

async function callCirculation(pool, args) {
  const result = await pool.query(
    "select public.process_loan_transaction($1,$2,$3,$4,$5,null) as result",
    [args.schoolId, args.bookId, args.memberId, args.action, args.actorId],
  );
  return result.rows[0].result;
}

test("PostgreSQL migrations, RLS, activation, and concurrent circulation", { skip: !enabled }, async (t) => {
  const pool = new Pool({ connectionString: databaseUrl, max: 20 });
  try {
    await applyMigrations(pool);

    await t.test("RLS hardening and migration 009 permissions are present", async () => {
      const rls = await pool.query(`
        select c.relname, c.relrowsecurity
          from pg_class c
         where c.oid in ('public.profiles'::regclass, 'public.activation_invites'::regclass, 'public.activation_rate_limits'::regclass)
      `);
      assert.equal(rls.rowCount, 3);
      assert.ok(rls.rows.every((row) => row.relrowsecurity));
      const oldClaimPolicy = await pool.query("select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_claim'");
      assert.equal(oldClaimPolicy.rowCount, 0);
      const bookPolicy = await pool.query("select with_check from pg_policies where schemaname='public' and tablename='books' and policyname='books_staff_update'");
      assert.ok(bookPolicy.rows[0]?.with_check);
      assert.equal((await pool.query("select has_table_privilege('authenticated','public.loans','INSERT') as allowed")).rows[0].allowed, false);
      assert.equal((await pool.query("select has_function_privilege('service_role','public.process_loan_transaction(uuid,uuid,uuid,text,uuid,date)','EXECUTE') as allowed")).rows[0].allowed, true);
      assert.equal((await pool.query("select has_function_privilege('authenticated','public.process_loan_transaction(uuid,uuid,uuid,text,uuid,date)','EXECUTE') as allowed")).rows[0].allowed, false);
    });

    await t.test("activation rate limit is atomic across concurrent database connections", async () => {
      const fingerprint = randomBytes(32).toString("hex");
      const attempts = await Promise.all(Array.from({ length: 8 }, () => pool.query(
        "select public.consume_activation_attempt($1,3,900) as result",
        [fingerprint],
      )));
      const allowed = attempts.filter((item) => item.rows[0].result.allowed).length;
      const blocked = attempts.filter((item) => !item.rows[0].result.allowed).length;
      assert.equal(allowed, 3);
      assert.equal(blocked, 5);
    });

    await t.test("activation invitation is consumed exactly once", async () => {
      const suffix = randomUUID().slice(0, 8);
      const { schoolId } = await createSchoolWithActor(pool, `invite-${suffix}`);
      const memberId = await addMember(pool, schoolId, 2, suffix);
      const tokenHash = randomBytes(32).toString("hex");
      await pool.query(
        "insert into public.activation_invites (school_id,profile_id,token_hash,expires_at) values ($1,$2,$3,now()+interval '7 days')",
        [schoolId, memberId, tokenHash],
      );
      const candidateUserId = randomUUID();
      const first = await pool.query(
        "select public.consume_activation_invite($1,$2,$3,$4) as result",
        [tokenHash, candidateUserId, `NISN-${suffix}-2`, `siswa.${suffix}`],
      );
      assert.equal(first.rows[0].result.ok, true);
      const second = await pool.query(
        "select public.consume_activation_invite($1,$2,$3,$4) as result",
        [tokenHash, randomUUID(), `NISN-${suffix}-2`, `siswa.${suffix}`],
      );
      assert.equal(second.rows[0].result.ok, false);
      const profile = await pool.query("select user_id,username from public.profiles where id=$1", [memberId]);
      assert.equal(profile.rows[0].user_id, candidateUserId);
      assert.equal(profile.rows[0].username, first.rows[0].result.username);
      const invite = await pool.query("select consumed_at from public.activation_invites where token_hash=$1", [tokenHash]);
      assert.ok(invite.rows[0].consumed_at);
    });

    await t.test("concurrent borrows never oversell; concurrent returns increment once", async () => {
      const suffix = randomUUID().slice(0, 8);
      const { schoolId, actorId } = await createSchoolWithActor(pool, `circulation-${suffix}`);
      const bookId = await addBook(pool, schoolId, 1001, 2);
      const memberIds = await Promise.all(Array.from({ length: 8 }, (_, i) => addMember(pool, schoolId, i + 2, suffix)));
      const outcomes = await Promise.all(memberIds.map((memberId) => callCirculation(pool, {
        schoolId, bookId, memberId, action: "borrow", actorId,
      })));
      const successes = outcomes.filter((row) => row.ok);
      const noStock = outcomes.filter((row) => row.code === "no_copies");
      assert.equal(successes.length, 2);
      assert.equal(noStock.length, 6);
      const afterBorrow = await pool.query("select available,copies from public.books where id=$1", [bookId]);
      assert.equal(afterBorrow.rows[0].available, 0);
      assert.equal(afterBorrow.rows[0].available >= 0 && afterBorrow.rows[0].available <= afterBorrow.rows[0].copies, true);
      const openLoans = await pool.query("select count(*)::int as count from public.loans where book_id=$1 and status='dipinjam'", [bookId]);
      assert.equal(openLoans.rows[0].count, 2);

      const returnedMember = successes[0].loan.member_id;
      const returns = await Promise.all([
        callCirculation(pool, { schoolId, bookId, memberId: returnedMember, action: "return", actorId }),
        callCirculation(pool, { schoolId, bookId, memberId: returnedMember, action: "return", actorId }),
      ]);
      assert.equal(returns.filter((row) => row.ok).length, 1);
      assert.equal(returns.filter((row) => row.code === "no_open_loan").length, 1);
      const afterReturn = await pool.query("select available,copies from public.books where id=$1", [bookId]);
      assert.equal(afterReturn.rows[0].available, 1);
      assert.equal(afterReturn.rows[0].available <= afterReturn.rows[0].copies, true);
      const total = await pool.query("select count(*)::int as count from public.loans where book_id=$1 and status='dipinjam'", [bookId]);
      assert.equal(total.rows[0].count, 1);
      const logs = await pool.query("select count(*)::int as count from public.activity_logs where school_id=$1 and entity='loans'", [schoolId]);
      assert.equal(logs.rows[0].count, 3);
    });
  } finally {
    await pool.end();
  }
});
