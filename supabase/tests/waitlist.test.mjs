// Database tests: applies the migration to an in-memory Postgres (PGlite) with stubbed
// Supabase roles/auth, then checks dedupe, rate limiting, RLS, column grants and audit.
// Run: pnpm test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const db = new PGlite();
let failed = 0;
const ok = (c, m) => { if (!c) failed++; console.log(c ? "PASS" : "FAIL", m); };
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`);
await db.exec(readFileSync(new URL("../migrations/20261205000000_waitlist.sql", import.meta.url), "utf8"));
// A lead from before WhatsApp became required: e-mail only.
await db.exec("insert into public.waitlist_leads (role, contact_name, channel, contact, consent_given_at, consent_policy_version) values ('parent','Old Lead','email','old@mail.kz', now(), 'v0')");
await db.exec(readFileSync(new URL("../migrations/20261217000000_whatsapp_required.sql", import.meta.url), "utf8"));
ok(true, "migrations applied");
ok((await db.query("select channel, email from public.waitlist_leads where contact='old@mail.kz'")).rows[0].channel === "email", "old e-mail-only lead kept");
await db.exec("delete from public.waitlist_leads where contact='old@mail.kz'; truncate public.admin_audit_log");

const hash = "a".repeat(64);
const submit = (role, contact, extra = {}) => db.query(
  `select public.submit_waitlist_lead($1,$2::public.lead_role,$3,$4,$5,$6,'v1',$7,null,$8,$9,null,null,null,null,'/','https://l.wa.me/',null,null) as r`,
  [extra.hash ?? hash, role, extra.name ?? "Айгерим", contact, extra.email ?? null, extra.org ?? null, extra.source ?? "whatsapp", extra.src ?? null, extra.utm ?? "whatsapp"]);

await db.exec("set role service_role");
ok((await submit("parent", "+77051234567")).rows[0].r === "created", "first submit created");
ok((await submit("parent", "+77051234567", { name: "Hacker" })).rows[0].r === "updated", "duplicate updated");
const row = (await db.query("select contact_name, submission_count, organization from public.waitlist_leads where contact = '+77051234567'")).rows[0];
ok(row.contact_name === "Айгерим" && row.submission_count === 2, "duplicate kept original name, count=2");
await submit("parent", "+77051234567", { email: "first@mail.kz", hash: "9".repeat(64) });
await submit("parent", "+77051234567", { email: "other@mail.kz", hash: "9".repeat(64) });
const withEmail = (await db.query("select channel, email, submission_count from public.waitlist_leads where contact = '+77051234567'")).rows[0];
ok(withEmail.channel === "phone" && withEmail.email === "first@mail.kz", "e-mail filled once, never overwritten");
ok((await submit("parent", "+77050000001", { org: "Should drop" })).rows[0].r === "created", "parent with org");
ok((await db.query("select organization from public.waitlist_leads where contact='+77050000001'")).rows[0].organization === null, "parent organization nulled");
await submit("center", "+77050000002", { org: "Радуга" });
ok((await submit("specialist", "+77050000004")).rows[0].r === "created", "5th submit from same ip allowed");
const r6 = (await submit("parent", "+77050000003")).rows[0].r;
ok(r6 === "rate_limited", `6th submit from same ip rate limited (${r6})`);
ok((await submit("parent", "+77050000003", { hash: "b".repeat(64) })).rows[0].r === "created", "other ip allowed");
try { await submit("parent", "not-a-phone", { hash: "c".repeat(64) }); ok(false, "bad phone rejected by CHECK"); } catch { ok(true, "bad phone rejected by CHECK"); }
try { await submit("parent", null, { hash: "e".repeat(64) }); ok(false, "missing phone rejected"); } catch { ok(true, "missing phone rejected"); }
try { await submit("parent", "+77050000010", { hash: "f".repeat(64), email: "Bad@Mail" }); ok(false, "bad email rejected by CHECK"); } catch { ok(true, "bad email rejected by CHECK"); }
try { await submit("parent", "+77050000009", { hash: "d".repeat(64), src: "bad src!" }); ok(false, "bad src rejected"); } catch { ok(true, "bad src rejected by CHECK"); }
await db.exec("reset role");

// anon: nothing
await db.exec("set role anon");
for (const [sql, label] of [
  ["select count(*) from public.waitlist_leads", "anon select"],
  ["insert into public.waitlist_leads (role, contact_name, channel, contact, consent_given_at, consent_policy_version) values ('parent','X Y','phone','+77050000099', now(), 'v')", "anon insert"],
  [`select public.submit_waitlist_lead('${hash}','parent','Name','+77050000098',null,null,'v',null,null,null,null,null,null,null,null,null,null,null,null)`, "anon rpc submit"],
  ["select count(*) from private.rate_limit_hits", "anon private schema"],
]) { try { await db.query(sql); ok(false, label + " blocked"); } catch { ok(true, label + " blocked"); } }
await db.exec("reset role");

// authenticated non-admin vs admin
const u1 = "11111111-1111-1111-1111-111111111111", u2 = "22222222-2222-2222-2222-222222222222";
await db.exec(`insert into auth.users values ('${u1}','admin@x'),('${u2}','user@x'); insert into public.admin_users values ('${u1}');`);
await db.exec(`set role authenticated; set request.jwt.claim.sub = '${u2}'`);
ok(Number((await db.query("select count(*) c from public.waitlist_leads")).rows[0].c) === 0, "non-admin sees 0 leads");
try { await db.query("select public.log_admin_event('export')"); ok(false, "non-admin log blocked"); } catch { ok(true, "non-admin log_admin_event blocked"); }
await db.exec(`set request.jwt.claim.sub = '${u1}'`);
ok(Number((await db.query("select count(*) c from public.waitlist_leads")).rows[0].c) === 5, "admin sees 5 leads (rate-limited one not stored)");
await db.query("update public.waitlist_leads set status='contacted', notes='called' where contact='+77051234567'");
try { await db.query("update public.waitlist_leads set contact_name='Changed'"); ok(false, "admin cannot edit name"); } catch { ok(true, "admin cannot edit contact_name (column grant)"); }
await db.query("select public.log_admin_event('export', null, '{\"rows\":5}')");
await db.query("delete from public.waitlist_leads where contact='+77050000001'");
const audit = (await db.query("select action, details from public.admin_audit_log order by id")).rows;
console.log("audit:", JSON.stringify(audit));
ok(audit.map(a => a.action).join() === "update,export,delete", "audit log has update, export, delete");
try { await db.query("insert into public.admin_audit_log (action) values ('export')"); ok(false, "admin cannot forge audit"); } catch { ok(true, "admin cannot insert audit rows directly"); }
await db.exec("reset role");
await db.exec("set role service_role");
try { await db.query("select public.purge_waitlist_leads(interval '1 day')"); ok(false, "purge guard"); } catch { ok(true, "purge refuses < 30 days"); }
ok((await db.query("select public.purge_waitlist_leads(interval '18 months') n")).rows[0].n === 0, "purge 18 months runs");

if (failed) { console.error(`${failed} check(s) failed`); process.exit(1); }
console.log("all database checks passed");
