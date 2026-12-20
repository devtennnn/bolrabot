import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
// The build imports this module to collect page data; only a running server needs the database.
if (!url && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("DATABASE_URL is not set");

// Every wait is bounded, so an unreachable or stale connection fails a request in seconds instead of hanging it.
// Works with Supabase's transaction pooler (no named statements).
const newPool = (connectionString: string | undefined, max: number) =>
  new Pool({ connectionString, max, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 5_000, query_timeout: 20_000 });
const make = (pool: Pool) => drizzle({ client: pool, schema });
type Db = ReturnType<typeof make>;

// Cloudflare Workers: a socket belongs to the request that opened it, so each request gets its own small pool.
// With a Hyperdrive binding it connects through Hyperdrive (Cloudflare keeps the real connections warm).
const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
const perRequest = new WeakMap<object, Db>();
function workersDb(): Db {
  const { env, ctx } = getCloudflareContext();
  let d = perRequest.get(ctx);
  if (!d) {
    const hyperdrive = (env as { HYPERDRIVE?: { connectionString: string } }).HYPERDRIVE;
    d = make(newPool(hyperdrive?.connectionString ?? url, 3));
    perRequest.set(ctx, d);
  }
  return d;
}

// Node (Vercel, local, tests): one pool per server instance (and per dev reload).
const g = globalThis as unknown as { __pg?: Pool; __db?: Db };
function nodeDb(): Db {
  if (!g.__db) {
    const pool = g.__pg ?? newPool(url, 5);
    if (process.env.NODE_ENV !== "production") g.__pg = pool;
    // On Vercel, closes idle connections before the instance is suspended, so a resumed instance never reuses a dead one.
    attachDatabasePool(pool);
    g.__db = make(pool);
  }
  return g.__db;
}

const current = onWorkers ? workersDb : nodeDb;
// `db` resolves to the right instance on every use, so callers keep importing one `db`.
export const db = new Proxy({} as Db, {
  get(_, prop) {
    const d = current();
    const v = Reflect.get(d, prop, d);
    return typeof v === "function" ? v.bind(d) : v;
  },
});
export { schema };
