import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
// The build imports this module to collect page data; only a running server needs the database.
if (!url && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("DATABASE_URL is not set");

// One pool per server instance (and per dev reload). Works with Supabase's transaction pooler (no named statements).
// Every wait is bounded, so an unreachable or stale connection fails a request in seconds instead of hanging it.
const g = globalThis as unknown as { __pg?: Pool };
const pool =
  g.__pg ??
  new Pool({
    connectionString: url,
    max: 5,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 5_000,
    query_timeout: 20_000,
  });
if (process.env.NODE_ENV !== "production") g.__pg = pool;
// On Vercel, closes idle connections before the instance is suspended, so a resumed instance never reuses a dead one.
attachDatabasePool(pool);

export const db = drizzle({ client: pool, schema });
export { schema };
