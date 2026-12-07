import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function args(argv) {
  const out = { email: "", bundles: [], since: "", deleteAccount: false, yes: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--email") out.email = (argv[++i] ?? "").trim().toLowerCase();
    else if (argv[i] === "--bundles") out.bundles = (argv[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    else if (argv[i] === "--since") out.since = (argv[++i] ?? "").trim();
    else if (argv[i] === "--delete-account") out.deleteAccount = true;
    else if (argv[i] === "--yes") out.yes = true;
  }
  return out;
}

function readEnv(dir) {
  const env = { ...process.env };
  for (const name of [".env", ".env.local"]) {
    const file = join(dir, name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
  }
  return env;
}

async function findUser(admin, email) {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`listUsers: ${error.message}`);
    const hit = data.users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (hit) return hit;
    if (data.users.length < 1000) return null;
  }
  return null;
}

const describe = (t) => `${t.uuid}  ${t.created_at}  ${t.data?.departure?.name ?? "?"} -> ${t.data?.venue?.name ?? "?"}`;

async function main() {
  const opts = args(process.argv.slice(2));
  if (!EMAIL_RE.test(opts.email)) throw new Error("Pass the test address: --email <address>");
  const bad = opts.bundles.filter((u) => !UUID_RE.test(u));
  if (bad.length) throw new Error(`Not trip UUIDs: ${bad.join(", ")}`);
  const since = opts.since ? Date.parse(opts.since) : NaN;
  if (opts.since && !Number.isFinite(since)) throw new Error("--since must be an ISO date, e.g. 2026-11-29T18:00:00Z");

  const cwd = process.cwd();
  const env = readEnv(cwd);
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Run from the app folder: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed (.env)");

  const require = createRequire(join(cwd, "package.json"));
  const { createClient } = require("@supabase/supabase-js");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const host = new URL(url).host;
  const columns = "uuid, created_at, user_id, email, data";

  const user = await findUser(db.auth.admin, opts.email);
  const reads = [];
  if (opts.bundles.length) reads.push(db.from("bundles").select(columns).in("uuid", opts.bundles));
  if (user && Number.isFinite(since)) {
    reads.push(db.from("bundles").select(columns).eq("user_id", user.id).gte("created_at", new Date(since).toISOString()));
  }
  const kept = [];
  if (user) kept.push(db.from("bundles").select(columns).eq("user_id", user.id));
  kept.push(db.from("bundles").select(columns).eq("email", opts.email));

  const [found, others] = await Promise.all([Promise.all(reads), Promise.all(kept)]);
  const failed = [...found, ...others].find((r) => r.error);
  if (failed) throw new Error(`read bundles: ${failed.error.message}`);

  // A passed UUID is deleted only if nothing ties it to another account or address.
  const ours = (row) =>
    (row.user_id == null || row.user_id === user?.id) &&
    (row.email == null || row.email.toLowerCase() === opts.email);
  const trips = new Map();
  const refused = new Map();
  for (const r of found) for (const row of r.data ?? []) (ours(row) ? trips : refused).set(row.uuid, row);
  const untouched = new Map();
  for (const r of others) for (const row of r.data ?? []) if (!trips.has(row.uuid)) untouched.set(row.uuid, row);
  const missing = opts.bundles.filter((u) => !trips.has(u) && !refused.has(u));

  console.log(`Supabase project: ${host}`);
  console.log(`Account ${opts.email}: ${user ? `found (${user.id}), created ${user.created_at}` : "not found"}`);
  console.log(`Account will be ${user && opts.deleteAccount ? "DELETED" : "kept"}${user && !opts.deleteAccount ? " (pass --delete-account to delete it)" : ""}`);
  console.log(`Trips to delete (${trips.size}):`);
  for (const t of trips.values()) console.log(`  ${describe(t)}`);
  if (refused.size) {
    console.log(`Refused, linked to another account or address (${refused.size}):`);
    for (const t of refused.values()) console.log(`  ${describe(t)}  user_id=${t.user_id ?? "-"}  email=${t.email ?? "-"}`);
  }
  if (missing.length) console.log(`Not found in ${host}: ${missing.join(", ")}`);
  console.log(`Trips linked to this account or address that stay (${untouched.size}):`);
  for (const t of untouched.values()) console.log(`  ${describe(t)}`);

  if (!opts.yes) {
    console.log("\nDry run. Run again with --yes to delete.");
    return;
  }

  if (trips.size) {
    const { error } = await db.from("bundles").delete().in("uuid", [...trips.keys()]);
    if (error) throw new Error(`delete bundles: ${error.message}`);
  }
  if (user && opts.deleteAccount) {
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw new Error(`delete account: ${error.message}`);
  }

  const left = trips.size ? await db.from("bundles").select("uuid").in("uuid", [...trips.keys()]) : { data: [] };
  if (left.error) throw new Error(`check deleted bundles: ${left.error.message}`);
  const stillUser = await findUser(db.auth.admin, opts.email);
  console.log(`\nDeleted ${trips.size} trip(s)${user && opts.deleteAccount ? " and the account" : ""}.`);
  console.log(`Left from the deleted list: ${left.data.length} trip(s). Account ${stillUser ? "present" : "gone"}.`);
  if (left.data.length || (user && opts.deleteAccount && stillUser)) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
