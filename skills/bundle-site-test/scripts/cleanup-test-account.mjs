import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function args(argv) {
  const out = { email: "", bundles: [], started: "", deleteAccount: false, yes: false };
  const value = (i) => {
    const v = argv[i + 1];
    if (!v || v.startsWith("--")) throw new Error(`${argv[i]} needs a value`);
    return v.trim();
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--email") out.email = value(i++).toLowerCase();
    else if (argv[i] === "--bundles") out.bundles = [...new Set(value(i++).toLowerCase().split(",").map((s) => s.trim()).filter(Boolean))];
    else if (argv[i] === "--started") out.started = value(i++);
    else if (argv[i] === "--delete-account") out.deleteAccount = true;
    else if (argv[i] === "--yes") out.yes = true;
    else throw new Error(`Unknown option: ${argv[i]}`);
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
  throw new Error("listUsers: too many accounts to tell whether this address has one");
}

async function main() {
  const opts = args(process.argv.slice(2));
  if (!EMAIL_RE.test(opts.email)) throw new Error("Pass the test address: --email <address>");
  const bad = opts.bundles.filter((u) => !UUID_RE.test(u));
  if (bad.length) throw new Error(`Not trip UUIDs: ${bad.join(", ")}`);
  const deleting = opts.bundles.length > 0 || opts.deleteAccount;
  if (opts.yes && !deleting) throw new Error("Nothing to delete: pass --bundles or --delete-account");
  if (deleting && !opts.started) throw new Error("Pass the start of the test from your log: --started <UTC ISO date>");
  if (opts.started && !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(opts.started)) throw new Error("--started must be a UTC ISO date, e.g. 2026-11-29T18:00:00Z");
  const started = opts.started ? Date.parse(opts.started) : NaN;
  if (opts.started && !Number.isFinite(started)) throw new Error("--started is not a valid date");

  const cwd = process.cwd();
  const env = readEnv(cwd);
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Run from the app folder: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed (.env)");

  const require = createRequire(join(cwd, "package.json"));
  const { createClient } = require("@supabase/supabase-js");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const host = new URL(url).host;

  // The trip contents are never read: they can hold a home address.
  const readTrips = async (filter) => {
    const { data, error } = await filter(db.from("bundles").select("uuid, created_at, user_id, email"));
    if (error) throw new Error(`read bundles: ${error.message}`);
    return data;
  };

  const user = await findUser(db.auth.admin, opts.email);
  const passed = new Set(opts.bundles);
  const found = passed.size ? await readTrips((q) => q.in("uuid", opts.bundles)) : [];
  const otherOwned = async () => (user ? (await readTrips((q) => q.eq("user_id", user.id))).filter((t) => !passed.has(t.uuid)) : []);
  const owned = await otherOwned();
  const byEmail = (await readTrips((q) => q.eq("email", opts.email))).filter((t) => !passed.has(t.uuid) && (!user || t.user_id !== user.id));

  const beforeTest = (row) => !(Date.parse(row.created_at) >= started);
  const problems = [];
  for (const u of opts.bundles) if (!found.some((t) => t.uuid === u)) problems.push(`${u}: not found in ${host}`);
  for (const t of found) {
    if (t.user_id != null && t.user_id !== user?.id) problems.push(`${t.uuid}: belongs to another account`);
    else if (t.email != null && t.email.toLowerCase() !== opts.email) problems.push(`${t.uuid}: saved with another address`);
    else if (beforeTest(t)) problems.push(`${t.uuid}: created before the test`);
  }
  if (opts.deleteAccount) {
    if (!user) problems.push("account: not found");
    else if (beforeTest(user)) problems.push("account: created before the test");
    // bundles.user_id is "on delete cascade": deleting the account deletes these too.
    if (owned.length) problems.push(`account: owns ${owned.length} trip(s) that were not passed, and deleting it would delete them`);
  }

  console.log(`Supabase project: ${host}`);
  console.log(`Account ${opts.email}: ${user ? `found, created ${user.created_at}` : "not found"}`);
  console.log(`Other trips owned by this account: ${owned.length}`);
  console.log(`Other trips saved with this address: ${byEmail.length}`);
  if (deleting) {
    console.log(`Account: ${opts.deleteAccount ? "to delete" : "kept"}`);
    console.log(`Trips to delete: ${opts.bundles.length}`);
    for (const u of opts.bundles) console.log(`  ${u}`);
  }

  if (problems.length) {
    console.error(`\nRefused, nothing was deleted:\n${problems.map((p) => `  ${p}`).join("\n")}`);
    process.exitCode = 1;
    return;
  }
  if (!opts.yes) {
    console.log(deleting ? "\nDry run. Run again with --yes to delete." : "\nRead only, nothing to delete.");
    return;
  }

  if (opts.bundles.length) {
    const { error } = await db.from("bundles").delete().in("uuid", opts.bundles);
    if (error) throw new Error(`delete bundles: ${error.message}`);
    const left = await readTrips((q) => q.in("uuid", opts.bundles));
    if (left.length) throw new Error(`${left.length} trip(s) still there, account kept`);
    console.log(`\nDeleted ${opts.bundles.length} trip(s).`);
  }
  if (opts.deleteAccount) {
    // Read again: a trip may have been added since the first check.
    if ((await otherOwned()).length) throw new Error("The account now owns another trip: account kept");
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw new Error(`delete account: ${error.message}`);
    if (await findUser(db.auth.admin, opts.email)) throw new Error("The account is still there");
    console.log("Deleted the account.");
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
