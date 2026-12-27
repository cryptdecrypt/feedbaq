const STEPS = [
  { t: "Connect", d: "Link a Google Form or Sheet, or use the API. Reviews are pulled hourly, daily or weekly." },
  { t: "Redact", d: "Emails, phone numbers, cards and tokens are removed before text leaves." },
  { t: "Decide", d: "AI reads mood, urgency and risk of losing the customer, then picks one action." },
  { t: "Alert", d: "Urgent ones go to Telegram, Slack or Discord at once. The queue is sorted by urgency." },
  { t: "Follow up", d: "Status, owner and notes for your team." },
];

export function FlowDiagram() {
  return (
    <ol className="relative grid gap-8 md:grid-cols-5 md:gap-6">
      <span className="absolute left-[7px] top-2 hidden h-px w-[calc(100%-14px)] bg-line md:block" aria-hidden="true" />
      {STEPS.map((s, i) => (
        <li key={s.t} className="relative md:pt-8">
          <span className="absolute left-0 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-foreground bg-background md:top-0" aria-hidden="true" />
          <div className="pl-7 md:pl-0">
            <h3 className="font-display text-lg font-semibold"><span className="mr-2 text-muted">{i + 1}</span>{s.t}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted">{s.d}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
