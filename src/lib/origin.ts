/** True when a browser says the request comes from another site. "null" (sandboxed frames) counts as another site. */
export function foreignOrigin(req: Request) {
  const origin = req.headers.get("origin");
  return Boolean(origin) && (!URL.canParse(origin!) || new URL(origin!).host !== req.headers.get("host"));
}
