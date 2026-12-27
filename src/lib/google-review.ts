/** Only Google's own review and map links, so a workspace cannot use its public page to send customers somewhere else. */
export function isGoogleReviewUrl(raw: string): boolean {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  return ["g.page", "maps.app.goo.gl", "share.google"].includes(u.hostname) || /^(www\.|maps\.|search\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(u.hostname);
}
