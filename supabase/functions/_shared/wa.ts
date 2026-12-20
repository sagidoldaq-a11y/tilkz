import { createClient } from "jsr:@supabase/supabase-js@2";

export const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const D360 = "https://waba-v2.360dialog.io";

let cfgCache: Record<string, string> | null = null;
export async function cfg(key: string): Promise<string | undefined> {
  if (!cfgCache) {
    const { data } = await db.from("bot_config").select("key,value");
    cfgCache = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  }
  return cfgCache[key];
}

export async function log(phone: string | null, direction: string, kind: string, body: string, ok: boolean, info = "") {
  await db.from("wa_log").insert({ phone, direction, kind, body: body.slice(0, 4000), ok, info: info.slice(0, 2000) });
}

/** Бір мәтіндік хабарлама жібереді. API кілті жоқ болса, тек журналға жазады. */
export async function sendText(to: string, body: string, kind: string): Promise<boolean> {
  const key = Deno.env.get("D360_API_KEY");
  if (!key) { await log(to, "out", kind, body, false, "D360_API_KEY жоқ (сынақ режимі)"); return false; }
  try {
    const r = await fetch(`${D360}/messages`, {
      method: "POST",
      headers: { "D360-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", recipient_type: "individual", to,
        type: "text", text: { body, preview_url: true },
      }),
    });
    const t = await r.text();
    await log(to, "out", kind, body, r.ok, `${r.status} ${t}`);
    return r.ok;
  } catch (e) {
    await log(to, "out", kind, body, false, String(e));
    return false;
  }
}

export async function sendAll(to: string, msgs: string[], kind: string) {
  let ok = true;
  for (const m of msgs) ok = (await sendText(to, m, kind)) && ok;
  return ok;
}

export async function setWebhook(url: string) {
  const key = Deno.env.get("D360_API_KEY");
  if (!key) return { ok: false, info: "D360_API_KEY жоқ" };
  const r = await fetch(`${D360}/v1/configs/webhook`, {
    method: "POST",
    headers: { "D360-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  return { ok: r.ok, info: `${r.status} ${await r.text()}` };
}
