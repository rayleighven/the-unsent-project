import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

/**
 * Pooled Neon HTTP driver.
 *
 * The HTTP driver is stateless, so it is a safe fit for serverless functions
 * (no sockets to leak between invocations). It does not support interactive
 * transactions; every write path here is designed around single statements or
 * idempotent retries instead.
 */
const sqlClient = neon(getServerEnv().DATABASE_URL);

export const db = drizzle(sqlClient, { schema });

export type Database = typeof db;
