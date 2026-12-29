import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { REPO, SUPPORT } from "@/lib/assistant";
import { FREE_REPORT_DAYS, FREE_USERS } from "@/lib/plan-limits";

export const metadata: Metadata = {
  title: "Docs: features, self-hosting and performance | Feedbaq",
  description: "What Feedbaq does, how to run it on your own server, how it is built, and what we have measured.",
};

const FEATURES: [string, string][] = [
  ["Review inbox", "Each review gets sentiment, topics, urgency and one recommended next step: escalate, reply, log the idea, thank or ignore. Owners, notes, status and automation rules."],
  ["Getting reviews in", "CSV upload, a published Google Sheet or CSV link, your own review page with QR poster, a REST API, and store or marketplace connectors where enabled."],
  ["AI reply drafts", "A draft you read and edit before sending. Nothing is posted for you."],
  ["Alerts", "Urgent reviews to Slack, Discord, Telegram or any compatible webhook. WhatsApp is not available yet."],
  ["Cashier", "Cart, cash drawer shifts, discounts, tax and service charge, pay later, saved orders, WhatsApp receipts, and a receipt design with 58 or 80 mm paper."],
  ["Products", "Stock, cost and profit, product photos, generated EAN-13 codes, printable barcode labels, CSV import and export."],
  ["Bookings and customers", "Staff bookings, an online booking page, customer history and unpaid balances."],
  ["Employees", "Owner, manager, viewer, cashier and staff roles. Clock in and out, lateness, optional location check, leave requests and approval, monthly summary."],
  ["Shifts and requests", "Weekly shift schedule, shift swaps, overtime, expense claims and salary loans with owner approval."],
  ["Payroll and branches", "Monthly payslips from salary, overtime, claims, late days, unpaid leave and loans. Branches with their own clock-in location and sales totals. Paid Crewora plans and self-hosted servers."],
  ["Phone app", "On a phone the app has bottom tabs and swipe-down sheets. Add it to the home screen to open it full screen, with pull to refresh. It needs an internet connection."],
  ["Reports and records", "Sales, expenses and best sellers, CSV and Google Sheets export, audit log."],
];

const ENV: [string, string][] = [
  ["POSTGRES_PASSWORD", "Required. Password of the bundled database."],
  ["JEV_API_KEY", "Required. Key for the review analysis service."],
  ["APP_PORT", "Local port, default 3000."],
  ["COMPOSE_PROFILES", "ai adds local reply drafts and help answers; web adds the bundled HTTPS proxy."],
  ["DOMAIN", "Your domain, used by the bundled proxy."],
  ["SECRETS_KEY", "Needed for connectors and Telegram: openssl rand -hex 32"],
  ["RESEND_API_KEY, MAIL_FROM", "Email confirmation and password reset. Without them, reset links are written to the server log."],
  ["HOSTED, ALLOW_SIGNUP", "Leave unset for your own shop. They turn on plan limits and public sign-up."],
  ["PRODUCT_ROOT, PRODUCT_DOMAINS", "Optional. One subdomain per product; see .env.example."],
];

const code = "overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100";
const th = "p-3 text-left text-xs font-semibold text-muted";
const td = "border-t border-line p-3 align-top";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section id={id} className="scroll-mt-28 space-y-3"><h2 className="font-display text-2xl font-bold">{title}</h2>{children}</section>;
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full text-sm"><thead className="bg-slate-50"><tr>{head.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={`${td} ${i === 0 ? "font-medium" : "text-muted"}`}>{c}</td>)}</tr>)}</tbody></table>
    </div>
  );
}

const TOC = [["features", "Features"], ["plans", "Plans"], ["self-host", "Self-hosting"], ["operate", "Running it"], ["tech", "How it is built"], ["performance", "Performance"], ["limits", "Known limits"]];

export default function Docs() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl space-y-10 px-4 py-10 sm:px-6">
        <div>
          <h1 className="font-display text-4xl font-bold">Docs</h1>
          <p className="mt-2 text-muted">What Feedbaq does, how to run it yourself, and what we have measured. Source code: <a className="font-semibold text-brand underline" href={REPO}>GitHub</a>.</p>
          <nav aria-label="On this page" className="mt-4 flex flex-wrap gap-2 text-sm">{TOC.map(([k, v]) => <a key={k} href={`#${k}`} className="rounded-full border border-line bg-white px-4 py-2 hover:border-brand hover:text-brand">{v}</a>)}</nav>
        </div>

        <Section id="features" title="Features"><Table head={["Area", "What you get"]} rows={FEATURES} /></Section>

        <Section id="plans" title="Plans">
          <p className="text-muted">The hosted service is sold as three products, each with its own plan: Echora (reviews), Kasora (cashier and booking) and Crewora (attendance, shifts and pay). Buy them one by one, or all three as All-in-One for less. Each has a Free plan; Crewora Free covers {FREE_USERS} people and history goes back {FREE_REPORT_DAYS} days. All numbers are on the <Link className="font-semibold text-brand underline" href="/#pricing">pricing table</Link>. A server you run yourself has no plan limits.</p>
        </Section>

        <Section id="self-host" title="Self-hosting">
          <p className="text-muted">Free under AGPL-3.0. You need Docker with Compose and your own key for the review analysis service. Everything is in the <a className="font-semibold text-brand underline" href={REPO}>GitHub repository</a>.</p>
          <pre className={code}>{`git clone ${REPO}.git
cd feedbaq
cp .env.example .env        # set POSTGRES_PASSWORD and JEV_API_KEY
docker compose up -d --build`}</pre>
          <p className="text-muted">The app listens on 127.0.0.1:3000. Put it behind HTTPS before opening it to the internet: use your own reverse proxy, or set <code>COMPOSE_PROFILES=web</code> and <code>DOMAIN</code> to use the bundled one. Then open the site and create the first admin account. Phone location for the attendance check only works over HTTPS.</p>
          <p className="text-muted">To draft replies and answer help questions on your own server, set <code>COMPOSE_PROFILES=ai</code> and download the model once (command in <code>docker-compose.yml</code>). Allow about 8 GB of RAM for it.</p>
          <Table head={["Setting", "What it does"]} rows={ENV} />
        </Section>

        <Section id="operate" title="Running it">
          <pre className={code}>{`# update
git pull && docker compose up -d --build

# backup (add to cron; the script's comment shows how), and restore
bash scripts/backup.sh
bash scripts/restore.sh <backup-file>

# health check
curl http://127.0.0.1:3000/api/health`}</pre>
          <p className="text-muted">Database changes are applied by the app when it starts. Take a backup before updating. Moving to another server is described in <a className="font-semibold text-brand underline" href={`${REPO}/blob/main/docs/MIGRATION.md`}>the migration guide</a>.</p>
        </Section>

        <Section id="tech" title="How it is built">
          <Table head={["Part", "Choice"]} rows={[
            ["Web app", "Next.js, React, Tailwind CSS"],
            ["Database", "PostgreSQL 16"],
            ["Review analysis", "An external classification service (United States). Emails, links, phone numbers, card numbers and token-like strings are removed and long text is shortened before sending."],
            ["Reply drafts and help answers", "A 7B language model running on the same server"],
            ["Access", "Passwords hashed with scrypt, HTTP-only session cookies, checks by role on the server, audit log"],
            ["Deploy", "Docker Compose: app, database, optional proxy and local model"],
          ]} />
        </Section>

        <Section id="performance" title="Performance">
          <p className="text-muted">Measured on 27 December 2026 on one small server: 2 virtual CPUs, 11 GB RAM, no GPU. Requests were sent from the server itself to a test copy, so internet delay and HTTPS are not included, and the data set was tiny. Treat these as an indication, not a promise.</p>
          <Table head={["Request", "Load", "Typical (median)", "Slowest 5% from", "Errors"]} rows={[
            ["Landing page", "300 requests, 10 at once", "55 ms", "85 ms", "0"],
            ["Product list, 30 items", "300 requests, 10 at once", "46 ms", "85 ms", "0"],
            ["Record a sale", "200 requests, 5 at once", "28 ms", "60 ms", "0"],
          ]} />
          <p className="text-muted">Memory in use on the live server: about 55 MB for the app, 33 MB for the database, and about 5 GB for the local model when it is loaded.</p>
          <h3 className="pt-2 font-semibold">AI</h3>
          <Table head={["Test", "Result", "Read this first"]} rows={[
            ["Next-step recommendation, English", "280 of 300 (93%)", "Invented test reviews written by an AI, and some rules were tuned on the same set. Accuracy on real reviews is not known yet."],
            ["Next-step recommendation, Indonesian", "94 of 102 (92%)", "Invented test reviews, labels not independently checked."],
            ["Help chat picks the right kind of answer", "20 of 21", "A small hand-written set."],
            ["Help chat answer written by the local model", "13 to 40 seconds", "No GPU. Ready-made answers arrive in under a second."],
          ]} />
          <p className="text-muted">The quality of reply drafts has not been measured. AI results can be wrong: check them before acting.</p>
        </Section>

        <Section id="limits" title="Known limits">
          <ul className="list-disc space-y-1 pl-5 text-muted">
            <li>Payments are recorded, not processed: there is no card reader or payment gateway at the till.</li>
            <li>No offline mode. Branches share one product list and stock.</li>
            <li>Payroll does not calculate income tax or social insurance, and does not transfer money.</li>
            <li>The location check relies on the phone and can be faked. Use it as a deterrent, not as proof.</li>
          </ul>
          <p className="text-muted">Questions: <a className="font-semibold text-brand underline" href={`mailto:${SUPPORT}`}>{SUPPORT}</a></p>
        </Section>
      </main>
    </>
  );
}
