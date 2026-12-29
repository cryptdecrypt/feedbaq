/** Posting a reply back to the place a review came from. No app imports, so the requests can be tested on their own. */
export type ReplySource = "google_play" | "appstore_connect" | "google_business";
/** Longest reply each platform accepts, in characters. */
export const REPLY_LIMIT: Record<ReplySource, number> = { google_play: 350, appstore_connect: 5970, google_business: 4000 };

export function replyRequest(type: ReplySource, config: Record<string, string>, reviewId: string, text: string): { url: string; method: "POST" | "PUT"; body: object } {
  if (type === "google_play") return { method: "POST", url: `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(config.packageName)}/reviews/${encodeURIComponent(reviewId)}:reply`, body: { replyText: text } };
  if (type === "appstore_connect") return { method: "POST", url: "https://api.appstoreconnect.apple.com/v1/customerReviewResponses", body: { data: { type: "customerReviewResponses", attributes: { responseBody: text }, relationships: { review: { data: { type: "customerReviews", id: reviewId } } } } } };
  // For Google Business the review id is its full resource name: accounts/1/locations/2/reviews/3
  return { method: "PUT", url: `https://mybusiness.googleapis.com/v4/${reviewId.split("/").map(encodeURIComponent).join("/")}/reply`, body: { comment: text } };
}

export async function sendReply(type: ReplySource, token: string, config: Record<string, string>, reviewId: string, text: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const q = replyRequest(type, config, reviewId, text);
  const r = await fetch(q.url, { method: q.method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(q.body), signal: AbortSignal.timeout(25000) });
  if (r.ok) return { ok: true };
  if (r.status === 401 || r.status === 403) return { ok: false, error: type === "google_play" ? "Google Play refused. In Play Console, give the service account the 'Reply to reviews' permission." : type === "appstore_connect" ? "Apple refused. The API key needs the Customer Support or Admin role." : "Google refused. Connect Google reviews again." };
  if (r.status === 404) return { ok: false, error: "That review no longer exists on the platform." };
  return { ok: false, error: `The platform answered with status ${r.status}. The reply was not posted.` };
}

const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
export type GoogleReview = { name?: string; starRating?: string; comment?: string; updateTime?: string };
/** A Google Business review as an inbox row. Reviews without words are skipped. */
export function googleRow(v: GoogleReview) {
  // Google appends its own translation to the original: keep what the customer wrote.
  const c = v.comment ?? "", original = c.includes("(Original)") ? c.split("(Original)").pop()! : c.split("(Translated by Google)")[0];
  const text = original.trim();
  return text && v.name ? { text, rating: STARS[v.starRating ?? ""] ?? null, createdAt: v.updateTime ? new Date(v.updateTime) : null, extId: v.name } : null;
}
