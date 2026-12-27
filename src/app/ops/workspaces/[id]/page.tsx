import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Table, requireOps, when } from "@/components/OpsUi";
import { Note } from "@/components/OpsAgentActions";
import { ensureSchema } from "@/db";
import { listBugs } from "@/lib/bugs";
import { customers, internalNote, members, planName, sources } from "@/lib/ops-data";

export const dynamic = "force-dynamic";

export default async function Workspace({ params }: { params: Promise<{ id: string }> }) {
  const gate = await requireOps();
  if (gate) return gate;
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  await ensureSchema();
  const [w] = await customers(id);
  if (!w) notFound();
  const [people, feeds, note, bugs] = [await members(id), await sources(id), await internalNote(id), (await listBugs()).filter((b) => b.workspace_id === id)];
  return (
    <>
      <Link href="/ops/workspaces" className="text-sm text-brand underline">← Customers</Link>
      <h1 className="font-display text-3xl font-bold break-words">{w.name}</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card title="Plan" value={planName(w)} note={`joined ${when(w.created_at)}`} />
        <Card title="Reviews this month" value={w.decided} />
        <Card title="Sales, 30 days" value={w.sales} />
        <Card title="Last activity" value={w.last ? when(w.last) : "none"} />
      </div>
      <Note workspaceId={id} initial={note} />
      <h2 className="font-display text-xl font-bold">People</h2>
      <Table empty="No members." head={["Name", "Email", "Role", "Joined"]} rows={people.map((m) => [m.name, <a key="e" className="text-brand underline" href={`mailto:${m.email}`}>{m.email}</a>, m.role, when(m.created_at)])} />
      <h2 className="font-display text-xl font-bold">Connected sources</h2>
      <Table empty="No sources." head={["Name", "Type", "Last run", "Error"]} rows={feeds.map((s) => [s.name, s.type, when(s.last_run_at), s.last_error ?? "-"])} />
      <h2 className="font-display text-xl font-bold">Bug reports</h2>
      <Table empty="No reports." head={["#", "Title", "Status"]} rows={bugs.map((b) => [<Link key="b" className="text-brand underline" href={`/ops/bugs/${b.id}`}>{b.id}</Link>, b.title, b.status])} />
    </>
  );
}
