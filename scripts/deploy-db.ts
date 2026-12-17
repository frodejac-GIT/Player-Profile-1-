// Runs on every deploy (see "vercel-build" in package.json), before `next build`:
// 1. applies the SQL migrations in drizzle/, 2. creates the pilot venue (Oche Oslo, lane 3) the first time only.
// Errors are printed in plain words (drizzle-kit's own migrate command fails without saying why).
// The connection string itself is never printed.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { venues, machines } from "../src/db/schema.ts";

const fail = (msg: string): never => { console.error(`\n✖ Database setup failed: ${msg}\n`); process.exit(1); };

const raw = (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "").trim();
if (!raw) fail("DATABASE_URL is not set. In Vercel: Settings → Environment Variables → add DATABASE_URL (the Neon address), then redeploy.");
let url: URL;
try { url = new URL(raw.replace(/^["']|["']$/g, "")); } catch { fail("DATABASE_URL is not a valid address. Paste only the part that starts with postgresql:// (no quotes, no 'psql' in front)."); }
if (!/^postgres(ql)?:$/.test(url!.protocol)) fail("DATABASE_URL must start with postgresql://");
// Migrations need a direct connection; Neon's pooled host has "-pooler" in its name, the direct one doesn't.
url!.hostname = url!.hostname.replace("-pooler.", ".");
console.log(`Database host: ${url!.hostname}`);

const client = postgres(url!.toString(), { max: 1, prepare: false, connect_timeout: 20, onnotice: () => {} });
const db = drizzle(client);
try {
  await migrate(db, { migrationsFolder: "drizzle" });
  console.log("✓ Database tables are up to date");
  if ((await db.select().from(venues).limit(1)).length === 0) {
    const [venue] = await db.insert(venues).values({ name: "Oche Oslo", city: "Oslo", country: "NO", address: "Torggata 26, 0183 Oslo" }).returning();
    await db.insert(machines).values({ venueId: venue!.id, lane: 3, label: "Lane 3", signingKeyId: "pilot" });
    console.log("✓ Created the pilot venue Oche Oslo with a machine on lane 3");
  }
  for (const m of await db.select({ id: machines.id, lane: machines.lane }).from(machines)) console.log(`Machine lane ${m.lane}: ${m.id}`);
} catch (e) {
  // Drizzle wraps driver errors ("Failed query: …"); the useful code and message are on the cause.
  const outer = e as { cause?: unknown; message?: string };
  const err = (outer.cause ?? outer) as { code?: string; message?: string };
  const hint = err.code === "28P01" ? "wrong password – copy the address again from Neon (after a password reset the old one stops working)."
    : err.code === "3D000" ? "the database name at the end of the address doesn't exist in Neon."
    : err.code === "ENOTFOUND" ? "the host name in the address is wrong."
    : err.code === "ECONNREFUSED" || err.code === "CONNECT_TIMEOUT" ? "could not reach the database – check the address."
    : "";
  await client.end({ timeout: 1 }).catch(() => {});
  fail(`${hint || err.message || String(e)}${err.code ? ` (code ${err.code})` : ""}`);
}
await client.end();
