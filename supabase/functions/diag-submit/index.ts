// Тегін тест нәтижесін қабылдайды (aitil.kz/nzm-bil/tegin-test/).
// Сілтемеде ?t=TOKEN болса, сол лидке талдауды WhatsApp-қа бірден жібереді.
import { analysisMessages, randCode, score } from "../_shared/analysis.ts";
import { DIAG_Q } from "../_shared/diag.ts";
import { db, sendAll } from "../_shared/wa.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ ok: false }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json({ ok: false }, 400); }

  const ans: Record<string, string> = {};
  for (const q of DIAG_Q) {
    const v = b?.ans?.[String(q.n)];
    if (v === undefined || v === null || v === "") { ans[String(q.n)] = ""; continue; }   // 20 минут бітіп, жауапсыз қалған сұрақ
    if (typeof v !== "string" || !Object.hasOwn(q.options, v)) return json({ ok: false, error: "ans" }, 400);
    ans[String(q.n)] = v;
  }
  const name = String(b?.name ?? "").trim().slice(0, 40);
  const grade = [4, 5, 6, 7].includes(Number(b?.grade)) ? Number(b.grade) : null;
  const token = typeof b?.t === "string" && /^[A-Z0-9]{8,10}$/.test(b.t) ? b.t : null;
  let code = typeof b?.code === "string" && /^[A-Z0-9]{6}$/.test(b.code) ? b.code : randCode(6);

  const { data: lead } = token
    ? await db.from("wa_leads").select("*").eq("token", token).maybeSingle()
    : { data: null };

  let row: any = null;
  for (let i = 0; i < 4 && !row; i++) {
    const { data, error } = await db.from("diag_results").insert({
      code, token, lead_id: lead?.id ?? null, child_name: name, grade, answers: ans, score: score(ans),
    }).select("*").single();
    if (data) row = data;
    else if (error?.code === "23505") code = randCode(6);
    else return json({ ok: false }, 500);
  }
  if (!row) return json({ ok: false }, 500);

  let sent = false;
  if (lead) {
    // Бір лидке тәулігіне 3 талдаудан артық жібермейміз (қайта-қайта шешсе)
    const since = new Date(Date.now() - 24 * 3600e3).toISOString();
    const { count } = await db.from("diag_results").select("id", { count: "exact", head: true })
      .eq("lead_id", lead.id).not("analysis_sent_at", "is", null).gte("created_at", since);
    if ((count ?? 0) < 3) {
      sent = await sendAll(lead.phone, analysisMessages(name, grade, ans), "analysis");
      if (sent) await db.from("diag_results").update({ analysis_sent_at: new Date().toISOString() }).eq("id", row.id);
    }
  }
  return json({ ok: true, code: row.code, sent });
});
