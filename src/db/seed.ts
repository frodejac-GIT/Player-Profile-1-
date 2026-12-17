// Seeds a venue and a machine so you can try the QR join flow locally.
// Run: npm run db:seed   (needs DATABASE_URL and a migrated database)
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { venues, machines } from "./schema.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const client = postgres(url, { max: 1 });
const db = drizzle(client);

const [venue] = await db.insert(venues).values({ name: "Oche Oslo", city: "Oslo", country: "NO", address: "Torggata 26, 0183 Oslo" }).returning();
const [machine] = await db.insert(machines).values({ venueId: venue!.id, lane: 3, label: "Lane 3", signingKeyId: "dev" }).returning();
console.log(`Seeded venue ${venue!.name} (${venue!.id}) and machine lane 3: ${machine!.id}`);
console.log(`Try it: MACHINE_ID=${machine!.id} npm run simulate:machine`);
await client.end();
