// Runs on every deploy (see "vercel-build" in package.json), after the migrations.
// Creates the pilot venue (Oche Oslo, lane 3) the first time only, so the machine ID never changes between deploys.
// The machine IDs are also listed on the pilot dashboard (/admin?token=…).
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { venues, machines } from "../src/db/schema.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const client = postgres(url, { max: 1, prepare: false });
const db = drizzle(client);

if ((await db.select().from(venues).limit(1)).length === 0) {
  const [venue] = await db.insert(venues).values({ name: "Oche Oslo", city: "Oslo", country: "NO", address: "Torggata 26, 0183 Oslo" }).returning();
  await db.insert(machines).values({ venueId: venue!.id, lane: 3, label: "Lane 3", signingKeyId: "pilot" });
  console.log("Created the pilot venue Oche Oslo with a machine on lane 3.");
}
for (const m of await db.select({ id: machines.id, lane: machines.lane }).from(machines)) console.log(`Machine lane ${m.lane}: ${m.id}`);
await client.end();
