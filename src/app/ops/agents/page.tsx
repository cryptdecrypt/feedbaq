import Link from "next/link";
import { Table, requireOps, when } from "@/components/OpsUi";
import { Decide, NewToken, Revoke } from "@/components/OpsAgentActions";
import { ensureSchema } from "@/db";
import { listProposals, listTokens } from "@/lib/agents";
import { KINDS, ROLES } from "@/lib/agents-rules";

export const dynamic = "force-dynamic";

export default async function Agents() {
  const gate = await requireOps();
  if (gate) return gate;
  await ensureSchema();
  const [proposals, tokens] = [await listProposals(), await listTokens()];
  const base = process.env.OPS_HOST ? `https://${process.env.OPS_HOST}` : "";
  return (
    <>
      <h1 className="font-display text-3xl font-bold">AI agents</h1>
      <p className="text-sm text-muted">An agent reads what its role allows and files proposals. It cannot change data, send messages or approve its own proposals.</p>

      <h2 className="font-display text-xl font-bold">Waiting for your decision</h2>
      {proposals.length === 0 && <p className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">No proposals yet.</p>}
      <ul className="space-y-3">{proposals.map((p) => (
        <li key={p.id} className="rounded-2xl border border-line bg-white p-4 text-sm">
          <p className="font-semibold break-words">#{p.id} {KINDS[p.kind]}: {p.title}</p>
          <p className="text-muted">{p.agent} · {when(p.created_at)} · {p.status}{p.workspace_id && <> · <Link className="text-brand underline" href={`/ops/workspaces/${p.workspace_id}`}>workspace {p.workspace_id}</Link></>}</p>
          <p className="mt-2 whitespace-pre-wrap break-words">{p.body}</p>
          {p.status === "waiting" && <div className="mt-3"><Decide id={p.id} /></div>}
        </li>))}</ul>

      <h2 className="font-display text-xl font-bold">Agent tokens</h2>
      <NewToken roles={Object.entries(ROLES).map(([k, r]) => [k, `${r.label}: ${r.reads.join(", ")}`])} />
      <Table empty="No tokens yet." head={["Name", "Role", "Expires", "Last used", "State"]}
        rows={tokens.map((t) => [t.name, t.role, when(t.expires_at), when(t.last_used), t.revoked_at ? "Revoked" : t.expired ? "Expired" : <Revoke key="r" id={t.id} />])} />

      <section className="rounded-2xl border border-line bg-white p-5 text-sm">
        <h2 className="font-display text-xl font-bold">How an agent connects</h2>
        <p className="mt-1 text-muted">Send the token in the Authorization header. Start with <code>me</code>, which lists what the role can read. Limit: 60 calls a minute.</p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs text-slate-100">{`curl -H "Authorization: Bearer $FEEDBAQ_OPS_TOKEN" ${base}/api/ops/agent/me

# read: overview, system, customers, connectors, bugs, orders, proposals
curl -H "Authorization: Bearer $FEEDBAQ_OPS_TOKEN" ${base}/api/ops/agent/bugs

# file a proposal (kind: reply, task or note)
curl -X POST -H "Authorization: Bearer $FEEDBAQ_OPS_TOKEN" -H "Content-Type: application/json" \\
  -d '{"kind":"task","title":"Source failing","body":"Workspace 3 key was rejected.","workspaceId":3}' \\
  ${base}/api/ops/agent/proposals`}</pre>
      </section>
    </>
  );
}
