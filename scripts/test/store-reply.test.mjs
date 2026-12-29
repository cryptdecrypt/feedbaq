import assert from "node:assert/strict";
import { test } from "node:test";
import { googleRow, replyRequest, sendReply } from "../../src/lib/store-reply.ts";

test("each platform gets the reply in its own shape, and the review id cannot escape the address", () => {
  const play = replyRequest("google_play", { packageName: "com.a.b" }, "gp:x/../y", "thanks");
  assert.ok(play.url.endsWith("/applications/com.a.b/reviews/gp%3Ax%2F..%2Fy:reply"));
  assert.deepEqual(play.body, { replyText: "thanks" });
  assert.equal(replyRequest("appstore_connect", {}, "r1", "hi").body.data.relationships.review.data.id, "r1");
  const g = replyRequest("google_business", {}, "accounts/1/locations/2/reviews/3", "hi");
  assert.equal(g.method, "PUT");
  assert.equal(g.url, "https://mybusiness.googleapis.com/v4/accounts/1/locations/2/reviews/3/reply");
});

test("a refused reply is reported, not treated as posted", async () => {
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("", { status: 403 });
    assert.equal((await sendReply("google_play", "t", { packageName: "a.b" }, "r", "x")).ok, false);
    globalThis.fetch = async () => new Response("{}", { status: 201 });
    assert.equal((await sendReply("appstore_connect", "t", {}, "r", "x")).ok, true);
  } finally { globalThis.fetch = real; }
});

test("a Google review keeps the customer's own words", () => {
  assert.equal(googleRow({ name: "n", starRating: "FIVE", comment: "Bagus sekali\n\n(Translated by Google)\nVery good" }).text, "Bagus sekali");
  assert.equal(googleRow({ name: "n", comment: "(Translated by Google) Very good\n\n(Original)\nBagus" }).text, "Bagus");
  assert.equal(googleRow({ name: "n", starRating: "ONE" }), null);
});
