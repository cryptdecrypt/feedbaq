import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const g = globalThis as unknown as { _pool?: Pool };
const pool = g._pool ?? new Pool({ connectionString: process.env.DATABASE_URL });
if (process.env.NODE_ENV !== "production") g._pool = pool;

export const db = drizzle(pool, { schema });

let ready: Promise<void> | null = null;
/** Membuat tabel jika belum ada (cukup untuk MVP, tanpa migrasi terpisah). */
export function ensureSchema() {
  ready ??= pool
    .query(
      `CREATE TABLE IF NOT EXISTS feedback (
        id SERIAL PRIMARY KEY,
        text TEXT NOT NULL,
        text_hash TEXT NOT NULL UNIQUE,
        source TEXT NOT NULL DEFAULT 'csv',
        rating INTEGER,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        status TEXT NOT NULL DEFAULT 'pending',
        category TEXT,
        labels JSONB,
        urgency REAL,
        sentiment REAL,
        churn_risk REAL,
        needs_human BOOLEAN,
        error TEXT
      );
      ALTER TABLE feedback ADD COLUMN IF NOT EXISTS topics JSONB;
      CREATE TABLE IF NOT EXISTS topic (
        key TEXT PRIMARY KEY, label TEXT NOT NULL, description TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS app_user (
        id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'viewer', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS session (
        token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL
      );
      ALTER TABLE feedback ADD COLUMN IF NOT EXISTS workflow TEXT NOT NULL DEFAULT 'new';
      ALTER TABLE feedback ADD COLUMN IF NOT EXISTS assignee_id INTEGER REFERENCES app_user(id) ON DELETE SET NULL;
      CREATE TABLE IF NOT EXISTS note (
        id SERIAL PRIMARY KEY, feedback_id INTEGER NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES app_user(id) ON DELETE SET NULL, body TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS audit_log (
        id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES app_user(id) ON DELETE SET NULL, action TEXT NOT NULL,
        target TEXT, detail JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS feedback_status_idx ON feedback(status);
      CREATE INDEX IF NOT EXISTS feedback_urgency_idx ON feedback(urgency DESC);`,
    )
    .then(() => migrateIdKeys());
  return ready;
}

import { asc, sql } from "drizzle-orm";
import { topic } from "./schema";
import { PRESETS, type Topic } from "@/lib/rubric";

/** Daftar topik aktif. Jika kosong, diisi dari preset "service". */
export async function getTopics(): Promise<Topic[]> {
  await ensureSchema();
  let rows = await db.select().from(topic).orderBy(asc(topic.position));
  if (rows.length === 0) {
    await replaceTopics(PRESETS.service.topics);
    rows = await db.select().from(topic).orderBy(asc(topic.position));
  }
  return rows.map((r) => ({ key: r.key, label: r.label, description: r.description }));
}

export async function replaceTopics(list: Topic[]) {
  await ensureSchema();
  await db.transaction(async (tx) => {
    await tx.delete(topic);
    if (list.length)
      await tx.insert(topic).values(list.map((t, i) => ({ key: t.key, label: t.label, description: t.description, position: i })));
  });
}

// Migrasi satu kali: kunci/label topik lama (Indonesia) -> Inggris. Idempotent.
const OLD: Array<[string, string, string]> = [
  ["kebersihan", "cleanliness", "Kebersihan"], ["antrean_jadwal", "wait_schedule", "Antrean & jadwal"], ["staf", "staff", "Staf & sikap"],
  ["harga_promo", "price_promo", "Harga & promo"], ["hasil", "results", "Hasil & efek"], ["fasilitas", "facilities", "Fasilitas & suasana"],
];
async function migrateIdKeys() {
  const preset = Object.fromEntries(PRESETS.service.topics.map((t) => [t.key, t]));
  for (const [o, n, oldLabel] of OLD) {
    const has = await db.execute(sql`SELECT 1 FROM topic WHERE key = ${o}`);
    if (has.rows[0]) {
      await db.execute(sql`UPDATE topic SET key = ${n} WHERE key = ${o} AND NOT EXISTS (SELECT 1 FROM topic WHERE key = ${n})`);
      await db.execute(sql`UPDATE feedback SET topics = replace(topics::text, ${'"' + o + '"'}, ${'"' + n + '"'})::jsonb WHERE topics::text LIKE ${"%\"" + o + "\"%"}`);
      await db.execute(sql`UPDATE feedback SET category = ${n} WHERE category = ${o}`);
      await db.execute(sql`UPDATE feedback SET labels = replace(labels::text, ${'"t_' + o + '"'}, ${'"t_' + n + '"'})::jsonb WHERE labels::text LIKE ${"%\"t_" + o + "\"%"}`);
    }
    await db.execute(sql`UPDATE topic SET label = ${preset[n].label}, description = ${preset[n].description} WHERE key = ${n} AND label = ${oldLabel}`);
  }
}
