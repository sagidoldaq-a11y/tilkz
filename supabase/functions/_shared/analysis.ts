import { DIAG_Q } from "./diag.ts";

export const TEST_URL = "https://aitil.kz/nzm-bil/tegin-test/";
export const KASPI_URL = "https://pay.kaspi.kz/pay/jdpfoyd9";
export const PRICE = "10 000 тг";
export const ACCESS = "12 ай";

export function testLink(token: string) {
  return `${TEST_URL}?t=${token}`;
}

export function greeting(token: string) {
  return [
    "Сәлеметсіз бе! Мен — қазақ тілінен НЗМ, БИЛ тренері Қазбек ұстазбын 😊",
    `Міне, 10 сұрақтық тегін тест: ${testLink(token)}`,
    "Шамамен 15 минут кетеді. Бала өзі, көмексіз шешсін.",
    "Тест біткен бойда толық талдауы осы чатқа автоматты түрде келеді.",
  ].join("\n");
}

export function reminder(token: string) {
  return [
    "Сәлеметсіз бе! Тегін тест сілтемесі осында тұр:",
    testLink(token),
    "Бала 15 минут бос болғанда шешсе, талдауы бірден осы чатқа келеді.",
  ].join("\n");
}

export type Answers = Record<string, string>;

export function score(ans: Answers) {
  return DIAG_Q.filter((q) => ans[String(q.n)] === q.answer).length;
}

function level(n: number) {
  if (n >= 8) return { t: "жақсы деңгей", m: "Негізгі дағдылар қалыптасқан. Емтиханға күрделірек сұрақтармен жаттығу керек." };
  if (n >= 5) return { t: "орташа деңгей", m: "Бірнеше дағдыны жүйелі жаттықтыру керек. Жүйелі жаттығу нәтижені тез көтереді." };
  return { t: "бастапқы деңгей", m: "Мәтінмен жұмыс дағдысын негізінен бастаған жөн. Ерте бастау – үлкен артықшылық." };
}

const MAX = 3500;

/** WhatsApp-қа кететін талдау хабарламалары (ретімен). */
export function analysisMessages(name: string, grade: number | null, ans: Answers): string[] {
  const right = DIAG_Q.filter((q) => ans[String(q.n)] === q.answer);
  const wrong = DIAG_Q.filter((q) => ans[String(q.n)] !== q.answer);
  const L = level(right.length);
  const who = [name?.trim(), grade ? `${grade}-сынып` : ""].filter(Boolean).join(", ");
  const out: string[] = [];

  let head = `*НЗМ, БИЛ тегін тест нәтижесі*\n${who ? who + ": " : ""}*${right.length}/${DIAG_Q.length}* (${L.t})\n${L.m}`;
  if (right.length) head += `\n\n*Мықты жағы:*\n${right.map((q) => "• " + q.skill).join("\n")}`;
  if (wrong.length) head += `\n\n*Жаттықтыру керек:*\n${wrong.map((q) => "• " + q.skill).join("\n")}`;
  out.push(head);

  if (wrong.length) {
    let cur = "*Қателер талдауы*";
    for (const q of wrong) {
      const a = ans[String(q.n)];
      const block = `*${q.n}. ${q.stem}*\n` +
        `Таңдағаны: ${a && q.options[a] ? `${a}) ${q.options[a]}` : "—"}\n` +
        `Дұрыс жауабы: ${q.answer}) ${q.options[q.answer]}\n` +
        q.explanation;
      if ((cur + "\n\n" + block).length > MAX) { out.push(cur); cur = block; }
      else cur += "\n\n" + block;
    }
    out.push(cur);
  }

  out.push([
    "*Не істеу керек?*",
    wrong.length
      ? "Бұл дағдылар НЗМ мен БИЛ-дің қазақ тілі бөлімінде тексеріледі. Оларды жүйелі жаттығумен тез жақсартуға болады."
      : "Негізі мықты. Емтиханда жоғары балл алу үшін емтиханға ұқсас күрделірек нұсқалармен жаттығу керек.",
    "",
    "«НЗМ, БИЛ. Қазақ тілі» тренажері (aitil.kz):",
    "• емтиханға ұқсас тест нұсқалары",
    "• әр сұраққа түсіндірме",
    "• дағдылар бойынша есеп",
    `Қолжетімділік: ${ACCESS}`,
    `Бағасы: ${PRICE}`,
    "",
    `Төлем: ${KASPI_URL}`,
    "Төлегеннен кейін осы чатқа «Төледім» деп жазыңыз, тренажерге кіру жолын жіберемін.",
  ].join("\n"));
  return out;
}

const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function randCode(n: number) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, (x) => ALPH[x % ALPH.length]).join("");
}
