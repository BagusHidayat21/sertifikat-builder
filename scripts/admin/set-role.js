/**
 * Manage the global role / subscription of an account (table `profiles`).
 *
 * Usage:
 *   node scripts/admin/set-role.js set <email> <owner|manager|staff|user> [--subscription=on|off] [--dry-run]
 *   node scripts/admin/set-role.js disable <email> [--dry-run]     (is_active = false, API answers 403)
 *   node scripts/admin/set-role.js enable <email> [--dry-run]
 *   node scripts/admin/set-role.js list [role]
 *
 * The account must already exist (register first): the profile row is created by the database
 * when the account is created. Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.
 */
require("dotenv").config({ path: ".env.local" });
const { createClient } = require("@supabase/supabase-js");

const ROLES = ["owner", "manager", "staff", "user"];
const PLATFORM_ROLES = ["admin_certivo", "team_certivo", "billing_certivo", "support_certivo"];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const args = process.argv.slice(2);
const flags = Object.fromEntries(
  args.filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")).map(([k, v]) => [k, v ?? true]),
);
const [command, emailArg, roleArg] = args.filter((a) => !a.startsWith("--"));
const dryRun = flags["dry-run"] === true;

function fail(msg) {
  console.error(`Error: ${msg}`);
  process.exit(1);
}

async function findProfile(email) {
  const normalized = String(email || "").toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) fail("a valid email is required");
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, role, platform_role, subscription, is_active")
    .eq("email", normalized)
    .maybeSingle();
  if (error) fail(error.message);
  if (!data) fail(`no account for ${normalized}. The person must register first.`);
  return data;
}

async function apply(profile, changes) {
  const summary = Object.entries(changes)
    .map(([k, v]) => `${k}: ${profile[k]} -> ${v}`)
    .join(", ");
  console.log(`${profile.email}  ${summary}`);
  if (dryRun) return console.log("(dry run, nothing written)");
  const { error } = await supabase.from("profiles").update(changes).eq("id", profile.id);
  if (error) fail(error.message);
  console.log("done");
}

async function main() {
  if (command === "set") {
    const role = String(roleArg || "").toLowerCase();
    if (!ROLES.includes(role)) fail(`role must be one of: ${ROLES.join(", ")}`);
    const profile = await findProfile(emailArg);
    const changes = { role };
    if (flags.subscription !== undefined) changes.subscription = flags.subscription === "on";
    if (flags.platform !== undefined) {
      const pRole = String(flags.platform).toLowerCase();
      if (pRole === "none" || pRole === "null" || pRole === "") {
        changes.platform_role = null;
      } else if (PLATFORM_ROLES.includes(pRole)) {
        changes.platform_role = pRole;
      } else {
        fail(`platform role must be one of: ${PLATFORM_ROLES.join(", ")}, none`);
      }
    }
    return apply(profile, changes);
  }
  if (command === "platform") {
    const pRole = String(roleArg || "").toLowerCase();
    const profile = await findProfile(emailArg);
    if (pRole === "none" || pRole === "null") {
      return apply(profile, { platform_role: null });
    }
    if (!PLATFORM_ROLES.includes(pRole)) {
      fail(`platform role must be one of: ${PLATFORM_ROLES.join(", ")}, none`);
    }
    return apply(profile, { platform_role: pRole });
  }
  if (command === "disable" || command === "enable") {
    return apply(await findProfile(emailArg), { is_active: command === "enable" });
  }
  if (command === "list") {
    let query = supabase.from("profiles").select("email, role, subscription, is_active").order("role").order("email");
    query = emailArg ? query.eq("role", emailArg.toLowerCase()) : query.neq("role", "user");
    const { data, error } = await query;
    if (error) fail(error.message);
    if (!data.length) return console.log("No matching accounts.");
    data.forEach((p) =>
      console.log(`${p.role.padEnd(8)} ${p.email}${p.subscription ? "  [subscription]" : ""}${p.is_active ? "" : "  [disabled]"}`),
    );
    return;
  }
  console.log(
    "Usage:\n  set <email> <owner|manager|staff|user> [--subscription=on|off] [--dry-run]\n  disable|enable <email> [--dry-run]\n  list [role]",
  );
}

main().catch((e) => fail(e.message));
