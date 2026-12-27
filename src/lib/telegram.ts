/** Telegram Bot API calls with a customer's own bot. The token is part of the URL, so errors are never logged or passed on. */
async function call<T>(token: string, method: string, body?: object): Promise<T | null> {
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}), signal: AbortSignal.timeout(8000), redirect: "manual" });
    const j = (await r.json()) as { ok?: boolean; result?: T };
    return j.ok ? (j.result as T) : null;
  } catch { return null; }
}

export const TOKEN = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/;
export const CHAT = /^(-?\d{4,20}|@[A-Za-z][A-Za-z0-9_]{4,31})$/;

export const sendTelegramTo = async (token: string, chat: string, text: string) =>
  (await call(token, "sendMessage", { chat_id: chat, text, link_preview_options: { is_disabled: true } })) !== null;

type Update = { message?: { chat: { id: number } }; channel_post?: { chat: { id: number } }; my_chat_member?: { chat: { id: number } } };
/** The chat that wrote to the bot most recently, so the customer does not have to look up a chat ID. */
export async function findChat(token: string): Promise<string | null> {
  const list = await call<Update[]>(token, "getUpdates");
  const last = list?.map((u) => u.message ?? u.channel_post ?? u.my_chat_member).filter(Boolean).at(-1);
  return last ? String(last.chat.id) : null;
}
