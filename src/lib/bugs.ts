import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimited } from "@/lib/auth";
import { sendMail } from "@/lib/mail";
import { appBase, notifyOwner } from "@/lib/ops";
import { BUG, BUG_STATUS, CATEGORY, SEVERITY, type BugStatus, type Category, type Severity } from "@/lib/rewards";

export type NewBug = { category: Category; title: string; page: string; steps: string; expected: string; actual: string; impact: string; device: string; file: Buffer | null; mime: string | null };

/** Saves a report; null when the workspace reached its daily limit. The workspace row is locked so parallel submissions cannot pass it. */
export async function createBug(ws: number, userId: number, b: NewBug): Promise<number | null> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM workspace WHERE id = ${ws} FOR NO KEY UPDATE`);
    const n = (await tx.execute(sql`SELECT count(*)::int AS n FROM bug_report WHERE workspace_id = ${ws} AND created_at > now() - interval '24 hours'`)).rows[0] as { n: number };
    if (n.n >= BUG.perDay) return null;
    const r = await tx.execute(sql`INSERT INTO bug_report (workspace_id, user_id, category, title, page, steps, expected, actual, impact, device, file, mime)
      VALUES (${ws}, ${userId}, ${b.category}, ${b.title}, ${b.page}, ${b.steps}, ${b.expected}, ${b.actual}, ${b.impact}, ${b.device}, ${b.file}, ${b.mime}) RETURNING id`);
    return (r.rows[0] as { id: number }).id;
  });
}

/** Reporter-written title made safe for a chat message: no links, mentions, commands or line breaks. Security titles are never shared. */
export function safeTitle(category: string, title: string) {
  if (category === "security") return "(hidden, open it in the ops panel)";
  return title.replace(/(?:https?:\/\/\S*|[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.\p{L}{2,}\S*)/giu, "[link]").replace(/[^\p{L}\p{N}\p{P} ]/gu, " ").replace(/[@/\\<>"`]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export async function notifyBug(id: number, category: Category, title: string) {
  if (rateLimited("bug-notify")) return; // a flood of reports must not flood the chat; every report stays visible in the ops panel
  await notifyOwner(`New bug report #${id}`, `Category: ${CATEGORY[category]}\nTitle from the reporter (not checked): "${safeTitle(category, title)}"\nReview: ${appBase()}/ops/bugs/${id}`);
}

export type MyBug = { id: number; category: string; title: string; status: string; severity: string | null; note: string; reward: number; created_at: string };
/** A member sees only their own reports, because a report may describe a security problem. */
export async function myBugs(ws: number, userId: number): Promise<MyBug[]> {
  return (await db.execute(sql`SELECT id, category, title, status, severity, note, reward, created_at FROM bug_report
    WHERE workspace_id = ${ws} AND user_id = ${userId} ORDER BY id DESC LIMIT 50`)).rows as unknown as MyBug[];
}

export type BugRow = MyBug & { email: string | null; workspace_id: number };
export async function listBugs(): Promise<BugRow[]> {
  return (await db.execute(sql`SELECT b.id, b.workspace_id, u.email, b.category, b.title, b.status, b.severity, b.note, b.reward, b.created_at
    FROM bug_report b LEFT JOIN app_user u ON u.id = b.user_id ORDER BY (b.status IN ('new', 'in_progress')) DESC, b.id DESC LIMIT 300`)).rows as unknown as BugRow[];
}

export type BugDetail = BugRow & { page: string; steps: string; expected: string; actual: string; impact: string; device: string; mime: string | null; decided_at: string | null };
export async function getBug(id: number): Promise<BugDetail | null> {
  const r = await db.execute(sql`SELECT b.id, b.workspace_id, u.email, b.category, b.title, b.page, b.steps, b.expected, b.actual, b.impact, b.device, b.mime,
    b.status, b.severity, b.note, b.reward, b.decided_at, b.created_at FROM bug_report b LEFT JOIN app_user u ON u.id = b.user_id WHERE b.id = ${id}`);
  return (r.rows[0] as unknown as BugDetail | undefined) ?? null;
}
export async function bugFile(id: number) {
  return (await db.execute(sql`SELECT file, mime FROM bug_report WHERE id = ${id} AND file IS NOT NULL`)).rows[0] as unknown as { file: Buffer; mime: string } | undefined;
}

/** Image type from the first bytes, never from the file name or the client's header. */
export function sniffImage(b: Buffer): "image/png" | "image/jpeg" | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}

type Decision = { ok: true; message: string } | { ok: false; error: string };
/** Changes the status. "valid" is final and adds the reward in the same transaction, so one report can only pay out once. */
export async function decideBug(id: number, to: Exclude<BugStatus, "new">, severity: Severity | null, note: string): Promise<Decision> {
  const b = await getBug(id);
  if (!b) return { ok: false, error: "Report not found." };
  if (to === "valid" && !severity) return { ok: false, error: "Choose a severity." };
  const reward = await db.transaction(async (tx) => {
    if (to !== "valid" || !severity) {
      const r = await tx.execute(sql`UPDATE bug_report SET status = ${to}, note = ${note}, decided_at = now() WHERE id = ${id} AND status NOT IN ('valid', ${to}) RETURNING id`);
      return r.rows.length ? 0 : null;
    }
    await tx.execute(sql`SELECT id FROM workspace WHERE id = ${b.workspace_id} FOR NO KEY UPDATE`);
    const used = (await tx.execute(sql`SELECT COALESCE(sum(reward), 0)::int AS n FROM bug_report WHERE workspace_id = ${b.workspace_id} AND status = 'valid' AND decided_at > now() - interval '365 days'`)).rows[0] as { n: number };
    const give = Math.max(0, Math.min(SEVERITY[severity].bonus, BUG.yearCap - used.n));
    const r = await tx.execute(sql`UPDATE bug_report SET status = 'valid', severity = ${severity}, note = ${note}, reward = ${give}, decided_at = now() WHERE id = ${id} AND status <> 'valid' RETURNING id`);
    if (!r.rows.length) return null;
    if (give) await tx.execute(sql`UPDATE workspace SET bonus_credits = bonus_credits + ${give} WHERE id = ${b.workspace_id}`);
    return give;
  });
  if (reward === null) return { ok: false, error: "Nothing changed: the report is already valid or already has that status." };

  const info = to !== "valid" ? "" : reward ? `${reward.toLocaleString("en-US")} bonus decisions were added to the workspace.` : "The workspace already reached the yearly reward limit, so no bonus was added.";
  const mail: Partial<Record<BugStatus, [string, string]>> = {
    valid: [`Bug report #${id} confirmed`, `Thank you. We confirmed bug report #${id} with severity ${severity ? SEVERITY[severity].label : ""}. ${info}`],
    rejected: [`Bug report #${id}: not accepted`, `Thank you for your report. We checked #${id} and could not accept it as a bug.`],
    duplicate: [`Bug report #${id}: already known`, `Thank you for your report. We already knew about the bug in #${id}, so it does not earn a reward.`],
  };
  const m = mail[to];
  if (m && b.email) await sendMail(b.email, m[0], `Hello,\n\n${m[1]}${note ? `\n\nOur note: ${note}` : ""}\n\nSee your reports: ${appBase()}/report-bug`);
  return { ok: true, message: `Status is now ${BUG_STATUS[to]}. ${info}`.trim() };
}
