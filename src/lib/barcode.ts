/** EAN-13 check digit for the first twelve digits. */
export const ean13Check = (d: string) => (10 - ([...d.slice(0, 12)].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0) % 10)) % 10;
export const isEan13 = (s: string) => /^\d{13}$/.test(s) && ean13Check(s) === Number(s[12]);

/** A scannable code not already in use. Numbers starting with 2 are reserved for a shop's own use, so they never collide with a factory barcode. */
export function randomCode(taken: ReadonlySet<string>): string {
  for (;;) {
    const d = "2" + [...crypto.getRandomValues(new Uint8Array(11))].map((n) => n % 10).join("");
    const code = d + ean13Check(d);
    if (!taken.has(code)) return code;
  }
}
