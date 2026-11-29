import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function args(argv) {
  const out = { email: "", bundles: [], yes: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--email") out.email = (argv[++i] ?? "").trim().toLowerCase();
    else if (argv[i] === "--bundles") out.bundles = (argv[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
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

async function main() {
  const opts = args(process.argv.slice(2));
  if (!EMAIL_RE.test(opts.email)) throw new Error("Pass the test address: --email <address>");
  const bad = opts.bundles.filter((u) => !UUID_RE.test(u));
  if (bad.length) throw new Error(`Not trip UUIDs: ${bad.join(", ")}`);

  const cwd = process.cwd();
  const env = readEnv(cwd);
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Run from the app folder: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed (.env)");

  const require = createRequire(join(cwd, "package.json"));
  const { createClient } = require("@supabase/supabase-js");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const user = await findUser(db.auth.admin, opts.email);
  const lists = [];
  if (user) lists.push(db.from("bundles").select("uuid, created_at, data").eq("user_id", user.id));
  lists.push(db.from("bundles").select("uuid, created_at, data").ilike("email", opts.email));
  if (opts.bundles.length) lists.push(db.from("bundles").select("uuid, created_at, data").in("uuid", opts.bundles));
  const results = await Promise.all(lists);
  const failed = results.find((r) => r.error);
  if (failed) throw new Error(`read bundles: ${failed.error.message}`);

  const trips = new Map();
  for (const r of results) for (const row of r.data ?? []) trips.set(row.uuid, row);
  const missing = opts.bundles.filter((u) => !trips.has(u));

  console.log(`Account ${opts.email}: ${user ? `found (${user.id}), created ${user.created_at}` : "not found"}`);
  console.log(`Trips to delete: ${trips.size}`);
  for (const t of trips.values()) {
    const d = t.data ?? {};
    console.log(`  ${t.uuid}  ${t.created_at}  ${d.departure?.name ?? "?"} -> ${d.venue?.name ?? "?"}`);
  }
  if (missing.length) console.log(`Already gone: ${missing.join(", ")}`);

  if (!opts.yes) {
    console.log("\nDry run. Run again with --yes to delete.");
    return;
  }

  if (trips.size) {
    const { error } = await db.from("bundles").delete().in("uuid", [...trips.keys()]);
    if (error) throw new Error(`delete bundles: ${error.message}`);
  }
  if (user) {
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw new Error(`delete account: ${error.message}`);
  }

  const left = await db.from("bundles").select("uuid").in("uuid", [...trips.keys(), ...opts.bundles]);
  const stillUser = await findUser(db.auth.admin, opts.email);
  console.log(`\nDeleted ${trips.size} trip(s)${user ? " and the account" : ""}.`);
  console.log(`Left: ${left.data?.length ?? "?"} trip(s), account ${stillUser ? "STILL PRESENT" : "gone"}.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
