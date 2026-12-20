// WhatsApp-бот (360dialog, Cloud API пішімі).
// POST ?k=KEY                 — 360dialog webhook: жаңа лидке сәлемдесу + жеке тест сілтемесі; «Код: XXXXXX» келсе — талдау
// GET  ?k=KEY&action=setup    — 360dialog-та webhook мекенжайын тіркейді
// POST ?k=KEY&action=remind   — 20–23 сағат бұрын сілтеме алып, тест шешпегендерге бір рет еске салу (pg_cron)
import { analysisMessages, greeting, randCode, reminder } from "../_shared/analysis.ts";
import { cfg, db, log, sendAll, sendText, setWebhook } from "../_shared/wa.ts";

const ok = (body: unknown = { ok: true }, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function newToken() {
  for (let i = 0; i < 5; i++) {
    const t = randCode(8);
    const { data } = await db.from("wa_leads").select("id").eq("token", t).maybeSingle();
    if (!data) return t;
  }
  return randCode(10);
}

// Лид белгісі: жарнамадан келген (referral) немесе тест/НЗМ/БИЛ туралы жазған.
// Оқушылар мен басқа таныстарға бот сәлемдесу жібермейді.
const LEAD_RE = /тест|нзм|ниш|бил|деңгей|деңгейін/i;

// Тест бетіндегі «WhatsApp-қа жіберу» батырмасынан келген нәтиже (сілтемесіз ашылған тест)
async function handleCode(from: string, text: string, leadId: string): Promise<boolean> {
  const m = text.match(/Код:\s*([A-Z0-9]{6})/i);
  if (!m) return false;
  const { data: res } = await db.from("diag_results").select("*").eq("code", m[1].toUpperCase()).maybeSingle();
  if (!res) return false;
  if (!res.analysis_sent_at) {
    const sent = await sendAll(from, analysisMessages(res.child_name ?? "", res.grade, res.answers), "analysis");
    await db.from("diag_results").update({
      lead_id: leadId,
      ...(sent ? { analysis_sent_at: new Date().toISOString() } : {}),
    }).eq("id", res.id);
  }
  return true;
}

async function onMessage(from: string, text: string, profile: string | null, fromAd: boolean) {
  await log(from, "in", "message", text, true, `${profile ?? ""}${fromAd ? " [ad]" : ""}`);
  const { data: lead } = await db.from("wa_leads").select("*").eq("phone", from).maybeSingle();

  if (!lead) {
    if (!fromAd && !LEAD_RE.test(text) && !/Код:\s*[A-Z0-9]{6}/i.test(text)) return;
    const token = await newToken();
    const { data: ins, error } = await db.from("wa_leads")
      .insert({ phone: from, token, profile_name: profile, first_msg: text.slice(0, 1000) })
      .select("*").single();
    if (error || !ins) { await log(from, "sys", "error", "", false, String(error?.message)); return; }
    if (await handleCode(from, text, ins.id)) return;
    if (await sendText(from, greeting(token), "greeting")) {
      await db.from("wa_leads").update({ greeted_at: new Date().toISOString() }).eq("id", ins.id);
    }
    return;
  }

  await db.from("wa_leads").update({ last_in_at: new Date().toISOString() }).eq("id", lead.id);
  await handleCode(from, text, lead.id);
  // Басқа хабарламаларға бот жауап бермейді: оларды мұғалім өзі жалғастырады.
}

async function remind() {
  const now = Date.now();
  const from = new Date(now - 23 * 3600e3).toISOString();
  const to = new Date(now - 20 * 3600e3).toISOString();
  const { data: leads } = await db.from("wa_leads").select("*")
    .is("reminded_at", null).gte("greeted_at", from).lte("greeted_at", to)
    .gte("last_in_at", new Date(now - 23.5 * 3600e3).toISOString());
  let n = 0;
  for (const l of leads ?? []) {
    const { count } = await db.from("diag_results").select("id", { count: "exact", head: true })
      .or(`lead_id.eq.${l.id},token.eq.${l.token}`);
    if (count) continue;
    await sendText(l.phone, reminder(l.token), "reminder");
    await db.from("wa_leads").update({ reminded_at: new Date().toISOString() }).eq("id", l.id);
    n++;
  }
  return n;
}

async function processBody(body: any) {
  for (const entry of body?.entry ?? []) {
    for (const ch of entry?.changes ?? []) {
      const v = ch?.value ?? {};
      const names: Record<string, string> = {};
      for (const c of v.contacts ?? []) if (c?.wa_id) names[c.wa_id] = c?.profile?.name ?? "";
      for (const msg of v.messages ?? []) {
        if (!msg?.from) continue;
        const text = msg.text?.body ?? msg.button?.text ?? msg.interactive?.button_reply?.title ?? `[${msg.type}]`;
        await onMessage(String(msg.from), String(text), names[msg.from] || null, !!msg.referral);
      }
    }
  }
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const key = await cfg("webhook_key");
  if (!key || url.searchParams.get("k") !== key) return ok({ ok: false }, 403);
  const action = url.searchParams.get("action");

  if (action === "setup") {
    const hook = `${Deno.env.get("SUPABASE_URL")}/functions/v1/wa-bot?k=${key}`;
    return ok(await setWebhook(hook));
  }
  if (action === "remind") return ok({ reminded: await remind() });
  if (req.method !== "POST") return ok();

  let body: any;
  try { body = await req.json(); } catch { return ok(); }
  // 360dialog 80 мс ішінде 200 жауап күтеді: өңдеуді фонда жүргіземіз
  const job = processBody(body).catch((e) => log(null, "sys", "error", "", false, String(e)));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(job); else await job;
  return ok();
});
