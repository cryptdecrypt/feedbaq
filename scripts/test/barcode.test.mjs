import assert from "node:assert/strict";
import { test } from "node:test";
import { isEan13, randomCode } from "../../src/lib/barcode.ts";

test("generated codes are valid in-store EAN-13 numbers", () => {
  assert.ok(isEan13("4006381333931"));
  assert.ok(!isEan13("4006381333932"));
  for (let i = 0; i < 200; i++) { const c = randomCode(new Set()); assert.ok(c.startsWith("2") && isEan13(c), c); }
});
