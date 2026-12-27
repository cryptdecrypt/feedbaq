"use client";
import { useState } from "react";
import { BizPage, card, input, money, primary, quiet, useBiz } from "@/components/biz";
import { ReceiptPaper, type ReceiptDesign } from "@/components/ReceiptPaper";
import { shrinkPhoto } from "@/lib/photo";
import { Skeleton } from "@/components/Mobile";

const SAMPLE = { number: 128, lines: [{ name: "Haircut", qty: 1, price: 12 }, { name: "Hair tonic", qty: 2, price: 4 }], discount: 0, service: 0, tax: 0, total: 20, paid: 25, owed: 0, method: "cash", staff: "Sari" };

export default function ReceiptDesignPage() {
  const { data, error, busy, act } = useBiz<{ design: ReceiptDesign | null; logo: string | null }>("receipt-design");
  return (
    <BizPage active="receipt" title="Receipt design" hint="What your printed receipt looks like." error={error}>
      {data ? <Editor key="editor" data={data} busy={busy} act={act} /> : <Skeleton />}
    </BizPage>
  );
}

function Editor({ data, busy, act }: { data: NonNullable<ReturnType<typeof useBiz<{ design: ReceiptDesign | null; logo: string | null }>>["data"]>; busy: boolean; act: ReturnType<typeof useBiz>["act"] }) {
  const [d, setD] = useState<ReceiptDesign>({ width: "80", showAddress: true, showStaff: true, header: "", footer: "Thank you!", ...data.design });
  const [logo, setLogo] = useState<string | null | undefined>(undefined);
  const [note, setNote] = useState("");
  const admin = data.role === "admin";
  const shown = logo === undefined ? data.logo : logo;
  const s = data.settings;
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { setLogo(await shrinkPhoto(file, 300)); setNote(""); }
    catch { setNote("That picture could not be read. Use a JPG, PNG or WebP file."); }
  }
  const check = (key: "showAddress" | "showPhone" | "showStaff", label: string) => (
    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={!!d[key]} onChange={(e) => setD({ ...d, [key]: e.target.checked })} />{label}</label>
  );
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
      <form className={`${card} space-y-3 print:hidden`} onSubmit={async (e) => { e.preventDefault(); setNote((await act({ action: "receipt.save", ...d, logo })) ? "Saved. New receipts use this design." : ""); }}>
        <label className="block text-xs text-muted">Text under the shop name<textarea maxLength={120} rows={2} className={`${input} py-2`} value={d.header} onChange={(e) => setD({ ...d, header: e.target.value })} /></label>
        <label className="block text-xs text-muted">Text at the bottom<textarea maxLength={200} rows={3} className={`${input} py-2`} value={d.footer} onChange={(e) => setD({ ...d, footer: e.target.value })} /></label>
        <label className="block text-xs text-muted">Paper width<select className={input} value={d.width} onChange={(e) => setD({ ...d, width: e.target.value as "58" | "80" })}><option value="58">58 mm</option><option value="80">80 mm</option></select></label>
        <div className="flex flex-wrap gap-x-5">{check("showAddress", "Address")}{check("showPhone", "Phone number")}{check("showStaff", "Served by")}</div>
        <div className="flex flex-wrap items-center gap-2">
          {data.free ? <p className="text-sm text-muted">A logo on the receipt is part of the paid plans.</p> : <label className={`${quiet} cursor-pointer focus-within:ring-2 focus-within:ring-brand`}>{shown ? "Change logo" : "Add logo"}<input type="file" accept="image/*" className="sr-only" onChange={pick} /></label>}
          {shown && <button type="button" className={quiet} onClick={() => setLogo(null)}>Remove logo</button>}
        </div>
        <p className="text-xs text-muted">The shop name, address and phone come from your Business profile.</p>
        {admin ? <button className={primary} disabled={busy}>Save design</button> : <p className="text-sm text-muted">Only an admin can change the design.</p>}
        <p role="status" className="text-sm text-brand">{note}</p>
      </form>
      <div className={`${card} space-y-3 md:w-[22rem]`}>
        <ReceiptPaper receipt={SAMPLE as never} shop={s} design={d} logo={data.free ? null : shown} fmt={(n) => money(n, s.currency)} />
        <button type="button" className={`${quiet} w-full print:hidden`} onClick={() => window.print()}>Print a test</button>
      </div>
    </div>
  );
}
