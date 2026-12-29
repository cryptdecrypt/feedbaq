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
      ALTER TABLE feedback ADD COLUMN IF NOT EXISTS decision TEXT;
      ALTER TABLE feedback ADD COLUMN IF NOT EXISTS decision_unsure BOOLEAN;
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
      CREATE INDEX IF NOT EXISTS feedback_urgency_idx ON feedback(urgency DESC);
      CREATE TABLE IF NOT EXISTS workspace (
        id SERIAL PRIMARY KEY, name TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'free', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS legacy_free BOOLEAN NOT NULL DEFAULT true;
      ALTER TABLE workspace ALTER COLUMN legacy_free SET DEFAULT false;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS telegram_token TEXT;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS telegram_chat TEXT;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS paddle_sub_id TEXT;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS paddle_customer_id TEXT;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS paddle_status TEXT;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS paddle_updated_at TIMESTAMPTZ;
      ALTER TABLE app_user ADD COLUMN IF NOT EXISTS workspace_id INTEGER REFERENCES workspace(id);
      ALTER TABLE app_user ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT true;
      ALTER TABLE feedback ADD COLUMN IF NOT EXISTS workspace_id INTEGER REFERENCES workspace(id) ON DELETE CASCADE;
      ALTER TABLE topic ADD COLUMN IF NOT EXISTS workspace_id INTEGER REFERENCES workspace(id) ON DELETE CASCADE;
      ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS workspace_id INTEGER REFERENCES workspace(id) ON DELETE CASCADE;
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM app_user WHERE workspace_id IS NULL) OR EXISTS (SELECT 1 FROM feedback WHERE workspace_id IS NULL)
           OR EXISTS (SELECT 1 FROM topic WHERE workspace_id IS NULL) THEN
          IF NOT EXISTS (SELECT 1 FROM workspace) THEN INSERT INTO workspace (name, plan) VALUES ('My workspace', 'free'); END IF;
          UPDATE app_user SET workspace_id = (SELECT min(id) FROM workspace) WHERE workspace_id IS NULL;
          UPDATE feedback SET workspace_id = (SELECT min(id) FROM workspace) WHERE workspace_id IS NULL;
          UPDATE topic SET workspace_id = (SELECT min(id) FROM workspace) WHERE workspace_id IS NULL;
          UPDATE audit_log SET workspace_id = (SELECT min(id) FROM workspace) WHERE workspace_id IS NULL;
        END IF;
      END $$;
      ALTER TABLE feedback DROP CONSTRAINT IF EXISTS feedback_text_hash_key;
      CREATE UNIQUE INDEX IF NOT EXISTS feedback_ws_hash_idx ON feedback(workspace_id, text_hash);
      ALTER TABLE feedback ADD COLUMN IF NOT EXISTS auto_classify BOOLEAN NOT NULL DEFAULT false;
      ALTER TABLE topic DROP CONSTRAINT IF EXISTS topic_pkey;
      CREATE UNIQUE INDEX IF NOT EXISTS topic_ws_key_idx ON topic(workspace_id, key);
      CREATE INDEX IF NOT EXISTS feedback_ws_status_idx ON feedback(workspace_id, status);
      CREATE TABLE IF NOT EXISTS usage (
        workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE, month TEXT NOT NULL,
        classified INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (workspace_id, month)
      );
      ALTER TABLE usage ADD COLUMN IF NOT EXISTS drafts INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS auth_token (
        token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
        kind TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL
      );
      CREATE TABLE IF NOT EXISTS auto_rule (
        id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE, name TEXT NOT NULL,
        enabled BOOLEAN NOT NULL DEFAULT true, cond JSONB NOT NULL, action JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS webhook_url TEXT;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS discord_url TEXT;
      ALTER TABLE app_user ADD COLUMN IF NOT EXISTS job_title TEXT;
      ALTER TABLE app_user ADD COLUMN IF NOT EXISTS phone TEXT;
      ALTER TABLE app_user ADD COLUMN IF NOT EXISTS work_start TEXT;
      -- Discord links saved in the shared box move to their own.
      UPDATE workspace SET discord_url = webhook_url, webhook_url = NULL WHERE discord_url IS NULL AND webhook_url ~ '^https://(discord|discordapp)[.]com/api/webhooks/';
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS pro_until TIMESTAMPTZ;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS signup_source TEXT;
      CREATE TABLE IF NOT EXISTS source_conn (
        id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
        type TEXT NOT NULL, name TEXT NOT NULL, config JSONB NOT NULL DEFAULT '{}', every_minutes INTEGER NOT NULL DEFAULT 1440,
        enabled BOOLEAN NOT NULL DEFAULT true, next_run_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_run_at TIMESTAMPTZ,
        last_status TEXT, last_error TEXT, last_new INTEGER NOT NULL DEFAULT 0, total_new INTEGER NOT NULL DEFAULT 0,
        fail_count INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      ALTER TABLE source_conn ADD COLUMN IF NOT EXISTS secret TEXT;
      ALTER TABLE feedback ADD COLUMN IF NOT EXISTS ext_id TEXT;
      ALTER TABLE feedback ADD COLUMN IF NOT EXISTS source_id INTEGER REFERENCES source_conn(id) ON DELETE SET NULL;
      CREATE TABLE IF NOT EXISTS connector_vote (
        workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE, connector TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (workspace_id, connector)
      );
      CREATE TABLE IF NOT EXISTS api_key (
        id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE, name TEXT NOT NULL,
        key_hash TEXT NOT NULL UNIQUE, prefix TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_used_at TIMESTAMPTZ
      );
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS bonus_credits INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS referral_code TEXT;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS referred_by INTEGER;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS referral_rewarded BOOLEAN NOT NULL DEFAULT false;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS referral_count INTEGER NOT NULL DEFAULT 0;
      CREATE UNIQUE INDEX IF NOT EXISTS workspace_referral_code_idx ON workspace(referral_code);
      CREATE TABLE IF NOT EXISTS promo (
        code TEXT PRIMARY KEY, bonus INTEGER NOT NULL, max_uses INTEGER, uses INTEGER NOT NULL DEFAULT 0, expires_at TIMESTAMPTZ
      );

      ALTER TABLE promo ADD COLUMN IF NOT EXISTS pro_days INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS promo_redemption (
        workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE, code TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (workspace_id, code)
      );
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS prepaid_plan TEXT;
      ALTER TABLE workspace ADD COLUMN IF NOT EXISTS prepaid_until TIMESTAMPTZ;
      CREATE TABLE IF NOT EXISTS payment_order (
        id TEXT PRIMARY KEY, workspace_id INTEGER REFERENCES workspace(id) ON DELETE SET NULL, user_id INTEGER REFERENCES app_user(id) ON DELETE SET NULL,
        plan TEXT NOT NULL, cycle TEXT NOT NULL, days INTEGER NOT NULL, amount INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', pay_type TEXT,
        hold_reason TEXT, applied_plan TEXT, applied_days INTEGER, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), paid_at TIMESTAMPTZ, fulfilled_at TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS payment_order_ws_idx ON payment_order(workspace_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS referral_reward (
        id SERIAL PRIMARY KEY, invitee_ws INTEGER UNIQUE REFERENCES workspace(id) ON DELETE SET NULL, referrer_ws INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
        source TEXT NOT NULL, order_id TEXT, status TEXT NOT NULL DEFAULT 'waiting', invitee_bonus INTEGER NOT NULL DEFAULT 0, referrer_bonus INTEGER NOT NULL DEFAULT 0,
        eligible_at TIMESTAMPTZ NOT NULL, granted_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS referral_reward_referrer_idx ON referral_reward(referrer_ws);
      CREATE TABLE IF NOT EXISTS bug_report (
        id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE, user_id INTEGER REFERENCES app_user(id) ON DELETE SET NULL,
        category TEXT NOT NULL, title TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', steps TEXT NOT NULL, expected TEXT NOT NULL, actual TEXT NOT NULL,
        impact TEXT NOT NULL DEFAULT '', device TEXT NOT NULL DEFAULT '', file BYTEA, mime TEXT, status TEXT NOT NULL DEFAULT 'new', severity TEXT,
        note TEXT NOT NULL DEFAULT '', reward INTEGER NOT NULL DEFAULT 0, decided_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS bug_report_ws_idx ON bug_report(workspace_id, created_at);
      CREATE TABLE IF NOT EXISTS google_sheet (
        workspace_id INTEGER PRIMARY KEY REFERENCES workspace(id) ON DELETE CASCADE, token TEXT NOT NULL, spreadsheet_id TEXT, last_export TIMESTAMPTZ
      );
      CREATE TABLE IF NOT EXISTS ops_token (
        id SERIAL PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL, last_used TIMESTAMPTZ, revoked_at TIMESTAMPTZ
      );
      CREATE TABLE IF NOT EXISTS ops_proposal (
        id SERIAL PRIMARY KEY, token_id INTEGER NOT NULL REFERENCES ops_token(id) ON DELETE CASCADE, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
        workspace_id INTEGER REFERENCES workspace(id) ON DELETE CASCADE, status TEXT NOT NULL DEFAULT 'waiting', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), decided_at TIMESTAMPTZ
      );
      CREATE TABLE IF NOT EXISTS ops_note (
        workspace_id INTEGER PRIMARY KEY REFERENCES workspace(id) ON DELETE CASCADE, note TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      UPDATE workspace SET plan = 'trial', pro_until = NULL WHERE plan = 'suspended'; -- the state no longer exists
      -- One subscription per product (lib/products.ts). No row means Free. The plan columns on workspace are no longer read.
      CREATE TABLE IF NOT EXISTS product_plan (
        workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE, product TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'trial',
        paddle_sub_id TEXT, paddle_customer_id TEXT, paddle_status TEXT, paddle_updated_at TIMESTAMPTZ,
        prepaid_plan TEXT, prepaid_until TIMESTAMPTZ, pro_until TIMESTAMPTZ, PRIMARY KEY (workspace_id, product)
      );
      ALTER TABLE payment_order ADD COLUMN IF NOT EXISTS product TEXT NOT NULL DEFAULT 'echora';
      INSERT INTO promo (code, bonus, max_uses) VALUES ('LAUNCH500', 500, 200) ON CONFLICT (code) DO NOTHING;
      INSERT INTO promo (code, bonus, max_uses, pro_days) VALUES ('PRO30', 0, 500, 30) ON CONFLICT (code) DO NOTHING;`,
    )
    .then(() => migrateIdKeys());
  return ready;
}

import { asc, eq, sql } from "drizzle-orm";
import { topic } from "./schema";
import { PRESETS, type Topic } from "@/lib/rubric";

/** Active topics of a workspace. If empty, seeded from the "service" preset. */
export async function getTopics(ws: number): Promise<Topic[]> {
  await ensureSchema();
  let rows = await db.select().from(topic).where(eq(topic.workspaceId, ws)).orderBy(asc(topic.position));
  if (rows.length === 0) {
    await replaceTopics(ws, PRESETS.service.topics);
    rows = await db.select().from(topic).where(eq(topic.workspaceId, ws)).orderBy(asc(topic.position));
  }
  return rows.map((r) => ({ key: r.key, label: r.label, description: r.description }));
}

export async function replaceTopics(ws: number, list: Topic[]) {
  await ensureSchema();
  await db.transaction(async (tx) => {
    await tx.delete(topic).where(eq(topic.workspaceId, ws));
    if (list.length)
      await tx.insert(topic).values(list.map((t, i) => ({ workspaceId: ws, key: t.key, label: t.label, description: t.description, position: i })));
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
