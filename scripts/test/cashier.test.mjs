import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

test("the server lets a cashier read every view the cashier's pages ask for", () => {
  const set = src("app/api/biz/[res]/route.ts").match(/CASHIER_VIEWS = new Set\(\[(.*?)\]\)/)[1];
  const allowed = new Set([...set.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  for (const page of ["pos", "bookings", "customers"]) {
    const code = src(`app/${page}/page.tsx`);
    // useBiz("view?…") and api("/api/biz/view?…")
    const views = [...code.matchAll(/(?:useBiz(?:<[^(]*>)?\(|\/api\/biz\/)[`"']?([a-z-]+)/g)].map((m) => m[1]);
    assert.ok(views.length, `no view found on ${page}`);
    // photo has its own route, open to cashiers; export is a link only an admin is shown.
    for (const v of views) if (v !== "photo" && v !== "export") assert.ok(allowed.has(v), `${page} reads "${v}", which a cashier may not`);
  }
});
