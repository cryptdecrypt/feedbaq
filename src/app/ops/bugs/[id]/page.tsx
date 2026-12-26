import Link from "next/link";
import { notFound } from "next/navigation";
import { BugActions } from "@/components/OpsActions";
import { getBug } from "@/lib/bugs";
import { opsUser } from "@/lib/ops";
import { BUG_STATUS, CATEGORY, SEVERITY, type BugStatus, type Category, type Severity } from "@/lib/rewards";

export const dynamic = "force-dynamic";
const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }) : "-");

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="grid gap-1 border-t border-line py-2 first:border-0 sm:grid-cols-[10rem_1fr]"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{children}</dd></div>;
}
function Block({ title, text }: { title: string; text: string }) {
  return <section><h2 className="text-sm font-semibold">{title}</h2><p className="mt-1 whitespace-pre-wrap break-words rounded-xl border border-line bg-white p-3 text-sm">{text || "-"}</p></section>;
}

export default async function OpsBug({ params }: { params: Promise<{ id: string }> }) {
  if (!(await opsUser())) notFound();
  const { id } = await params;
  const b = /^\d{1,9}$/.test(id) ? await getBug(Number(id)) : null;
  if (!b) notFound();
  return (
    <>
      <div>
        <h1 className="break-words text-2xl font-semibold tracking-tight">#{b.id} {b.title}</h1>
        <p className="mt-1 text-sm text-muted">Written by a user and not verified. Shown as plain text on purpose.</p>
      </div>
      <dl className="rounded-2xl border border-line bg-white px-5 py-3 text-sm">
        <Row k="Status">{BUG_STATUS[b.status as BugStatus] ?? b.status}</Row>
        <Row k="Category">{CATEGORY[b.category as Category] ?? b.category}</Row>
        <Row k="Reporter">{b.email ?? "-"} (workspace {b.workspace_id})</Row>
        <Row k="Received">{fmt(b.created_at)}</Row>
        <Row k="Page">{b.page}</Row>
        <Row k="Device">{b.device || "-"}</Row>
        <Row k="Screenshot">{b.mime ? <a href={`/api/ops/bugs/${b.id}/file`} target="_blank" rel="noreferrer" className="text-brand underline">Open image</a> : "None"}</Row>
        {b.status === "valid" && <Row k="Reward">{b.severity ? SEVERITY[b.severity as Severity]?.label ?? b.severity : "-"}: {b.reward ? `${b.reward.toLocaleString("en-US")} bonus decisions` : "yearly limit reached, no bonus"}</Row>}
        {b.note && <Row k="Note to reporter">{b.note}</Row>}
      </dl>
      <Block title="Steps" text={b.steps} /><Block title="Expected" text={b.expected} /><Block title="Actual" text={b.actual} /><Block title="Impact" text={b.impact} />
      {b.status === "valid" ? <p className="text-sm text-muted">Decided {fmt(b.decided_at)}. Valid is final, so the reward cannot be given twice.</p> : <BugActions id={b.id} />}
      <p className="text-sm"><Link href="/ops/bugs" className="text-brand underline">All reports</Link></p>
    </>
  );
}
