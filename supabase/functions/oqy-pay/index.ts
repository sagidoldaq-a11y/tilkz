// «Оқы. Түсін. Мазмұнда.» төлемі (Kaspi, Eleven Pay арқылы). Рұқсат тек төлем расталғанда ашылады.
//   POST {action:"start"}  (оқушының JWT-і) – тапсырыс пен төлем сілтемесі
//   POST {action:"check"}  (оқушының JWT-і) – төлемді тексеріп, рұқсатты ашу
//   Eleven Pay вебхугы     – хабарламаға сенбейміз, күйін өз кілтімізбен API-ден қайта сұраймыз
// Құпия кілт: Supabase → Edge Functions → Secrets → ELEVENPAY_API_KEY (payment.create, payment.read). Кілт жоқ болса – {status:"manual"}.
import { createClient } from "jsr:@supabase/supabase-js@2";

const PRICE = 5000;
const API = "https://pay.eleven.kz/api";
const KEY = Deno.env.get("ELEVENPAY_API_KEY") ?? "";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function api(path: string, body?: unknown) {
  const r = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${KEY}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`elevenpay ${r.status} ${(await r.text()).slice(0, 300)}`);
  return await r.json();
}
type Order = { id: string; user_id: string; amount: number; status: string; link_code: string | null; link_url: string | null };

/** Сілтеменің нақты күйі; төленген болса рұқсатты ашады. */
async function settle(o: Order): Promise<"paid" | "active" | "closed"> {
  if (o.status === "paid") return "paid";
  const l = await api(`/v1/payment-links/${encodeURIComponent(o.link_code!)}`);
  if (l.status === "paid" || l.status === "overpaid") {
    if (Number(l.amount) !== o.amount || l.currency !== "KZT") throw new Error("amount mismatch " + o.id);
    const { error } = await db.rpc("oqy_mark_paid", { p_order: o.id, p_ref: l.paid_payment_reference ?? null });
    if (error) throw error;
    return "paid";
  }
  return l.status === "active" ? "active" : "closed";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ ok: false }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json({ ok: false }, 400); }
  try {
    if (req.headers.has("x-elevenpay-event-id")) {
      const code = b?.data?.payment?.payment_link?.code;
      if (!KEY || b?.type !== "payment.succeeded" || typeof code !== "string") return json({ ok: true });
      const { data: o, error } = await db.from("oqy_orders").select("*").eq("link_code", code).maybeSingle();
      if (error) throw error;
      if (o && (await settle(o)) !== "paid") return json({ ok: false }, 503);   // әлі көрінбесе, вебхук қайта келеді
      return json({ ok: true });
    }

    const { data: u } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""));
    const uid = u?.user?.id;
    if (!uid) return json({ status: "auth" }, 401);
    const acc = await db.from("oqy_access").select("user_id").eq("user_id", uid).maybeSingle();
    if (acc.error) throw acc.error;
    if (acc.data) return json({ status: "open" });
    if (!KEY) return json({ status: "manual" });

    const cur = await db.from("oqy_orders").select("*").eq("user_id", uid).eq("status", "new").maybeSingle();
    if (cur.error) throw cur.error;
    let o: Order | null = cur.data;
    if (o?.link_code) {
      const s = await settle(o);
      if (s === "paid") return json({ status: "open" });
      if (s === "active") return json({ status: "pay", url: o.link_url });
      const { error } = await db.from("oqy_orders").update({ status: "closed" }).eq("id", o.id);
      if (error) throw error;
      o = null;
    }
    if (b?.action !== "start") return json({ status: "none" });
    if (!o) {
      const ins = await db.from("oqy_orders").insert({ user_id: uid, amount: PRICE }).select("*").single();
      if (ins.error) throw ins.error;
      o = ins.data as Order;
    }
    // Бір тапсырысқа қайта сұралса, API сол белсенді сілтемені қайтарады (merchant_order_id)
    const l = await api("/v1/payment-links", {
      amount: String(o.amount), title: "Оқы. Түсін. Мазмұнда. тренажері", description: "aitil.kz: барлық сабақ",
      merchant_order_id: o.id, success_url: "https://aitil.kz/oqy/?tolem=1", expires_in_seconds: 3 * 86400,
    });
    const up = await db.from("oqy_orders").update({ link_code: l.code, link_url: l.url }).eq("id", o.id);
    if (up.error) throw up.error;
    return json({ status: "pay", url: l.url });
  } catch (e) {
    console.error(e);
    return json({ status: "error" }, 503);
  }
});
