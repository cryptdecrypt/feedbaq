import { test } from "node:test";
import assert from "node:assert/strict";
import { foreignOrigin } from "../../src/lib/origin.ts";

const req = (origin) => new Request("https://shop.test/api/x", { headers: { host: "shop.test", ...(origin ? { origin } : {}) } });

test("only the site's own origin, or none at all, is let through", () => {
  assert.equal(foreignOrigin(req()), false);
  assert.equal(foreignOrigin(req("https://shop.test")), false);
  assert.equal(foreignOrigin(req("https://evil.test")), true);
  assert.equal(foreignOrigin(req("null")), true);
});
