import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// One connection pool per server process. Lazy so builds and tests don't need a database.
let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function db() {
  if (!_db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    // Serverless (Vercel): one connection per instance and no prepared statements, so it works with Neon's pooled URL.
    const serverless = Boolean(process.env.VERCEL);
    _db = drizzle(postgres(url, serverless ? { max: 1, prepare: false } : { max: 10 }), { schema });
  }
  return _db;
}

export { schema };
