import { Pool } from "pg";

// The single Postgres (Neon) pool for the whole app — import this; don't create `new Pool()` elsewhere.
//
// Why one long-lived pool: opening a connection to Neon costs ~3 s (TLS + auth over a ~250 ms
// round trip), while a query on an open connection costs ~250 ms. With a pool per file and pg's
// default 10 s idle timeout, nearly every request paid that 3 s once per pool it touched.
// - idleTimeoutMillis: keep idle connections open for 5 min instead of 10 s.
// - keepAlive: TCP keepalive so idle connections aren't silently dropped by NAT/proxies.
// - globalThis cache: dev hot-reload re-evaluates modules; reuse the existing pool instead of
//   leaking a new one (and new connections) on every edit.
const globalForPg = globalThis as unknown as { pgPool?: Pool };

const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    idleTimeoutMillis: 5 * 60 * 1000,
    keepAlive: true,
  });

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;

export default pool;
