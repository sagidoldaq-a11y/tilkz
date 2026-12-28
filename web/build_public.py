# Сайтты құрастырады (GitHub Pages):
#   index.html         – визитка (web/home.html)
#   nzm-bil/index.html – «НЗМ, БИЛ. Қазақ тілі» курсы (тест)
import html, json, pathlib, shutil
here = pathlib.Path(__file__).parent
root = here.parent

# 1) Визитка
#    (басты бет төменде жазылады: оған Supabase баптауы керек)
#    account.js – барлық беттегі «Кіру / есім / Шығу»
shutil.copyfile(here / "account.js", root / "account.js")

# 2) Тест беті
bank = json.loads((root / "content" / "bank_v1.json").read_text(encoding="utf-8"))
tpl = (here / "app.template.html").read_text(encoding="utf-8")
# ББ нұсқалар (bank_v1, bank_l1_v2, bank_l2_v1) курстан алынды: оқушыға тек ЖИ нұсқалар көрсетіледі.
# Олар мұғалім кабинетінде қалады (banks_all), бұрынғы нәтижелер сонда оқылады.
body = tpl.replace("/*__BANK__*/null", "null")
bank2 = json.loads((root / "content" / "bank_l2_v1.json").read_text(encoding="utf-8"))
body = body.replace("/*__BANK_L2__*/null", "null")
bank5 = json.loads((root / "content" / "bank_l1_v3.json").read_text(encoding="utf-8"))
body = body.replace("/*__BANK_L1_V3__*/null", "null")   # banks.json
bank4 = json.loads((root / "content" / "bank_l1_v2.json").read_text(encoding="utf-8"))
body = body.replace("/*__BANK_L1_V2__*/null", "null")
bank3 = json.loads((root / "content" / "bank_l2_v2.json").read_text(encoding="utf-8"))
body = body.replace("/*__BANK_L2_V2__*/null", json.dumps(bank3, ensure_ascii=False).replace("</", "<\\/"))
EXTRA = [("L1_V4", "bank_l1_v4.json"), ("L1_V5", "bank_l1_v5.json"), ("L2_V3", "bank_l2_v3.json"), ("L2_V4", "bank_l2_v4.json"), ("L2_V5", "bank_l2_v5.json"), ("L1_V6", "bank_l1_v6.json"), ("L1_V7", "bank_l1_v7.json"), ("L1_V8", "bank_l1_v8.json"), ("L1_V9", "bank_l1_v9.json"), ("L1_V10", "bank_l1_v10.json"), ("L2_V6", "bank_l2_v6.json"), ("L2_V7", "bank_l2_v7.json"), ("L2_V8", "bank_l2_v8.json"), ("L2_V9", "bank_l2_v9.json"), ("L2_V10", "bank_l2_v10.json"), ("L1_V11", "bank_l1_v11.json"), ("L1_V12", "bank_l1_v12.json"), ("L2_V11", "bank_l2_v11.json"), ("L2_V12", "bank_l2_v12.json")]
extra = {}
for slot, fn in EXTRA:   # 4-нұсқадан бастап: файл бар болса ғана қосылады
    f = (root / "content") / fn
    extra[slot] = json.loads(f.read_text(encoding="utf-8")) if f.exists() else None
    body = body.replace(f"/*__BANK_{slot}__*/null", "null")   # banks.json
assert "/*__BANK" not in body
# Тренажер рұқсаты: бетте тек 1-нұсқа (bank3) тұрады, бәрі nzm-bil/banks.json файлында.
# Файлды бет тек сатып алған оқушыға жүктейді (supabase/011_trainer_access.sql). Реті үлгідегі слоттардың ретімен бірдей.
import hashlib
_n = lambda s: int(s.split("_V")[1])
_l1 = [bank5] + [extra[s] for s in sorted((s for s in extra if s.startswith("L1_")), key=_n) if extra[s]]
_l2 = [bank3] + [extra[s] for s in sorted((s for s in extra if s.startswith("L2_")), key=_n) if extra[s]]
banks_json = json.dumps({"kk": _l1, "ru": _l2}, ensure_ascii=False, separators=(",", ":"))
LOCKED = {"kk": len(_l1) + len(_l2) - 1, "ru": len(_l2) - 1, "v": hashlib.sha256(banks_json.encode()).hexdigest()[:10]}
assert body.count("/*__LOCKED__*/null") == 1
body = body.replace("/*__LOCKED__*/null", json.dumps(LOCKED))
# Тіркелу мен нәтижелерді сақтау (Supabase). Ашық (publishable) кілт – сайттың кодында тұруға арналған;
# деректерді деректер қорындағы RLS ережелері қорғайды (supabase/001_init.sql).
SUPABASE = {"url": "https://yqfepngubehrupkitklr.supabase.co", "key": "sb_publishable_R_DvPrvev24GFHUtyGwhRw_r5CopZYH"}
assert body.count("/*__SUPABASE__*/null") == 1
body = body.replace("/*__SUPABASE__*/null", json.dumps(SUPABASE))
# «aitil» логотипі визиткаға апаратын сілтеме болады
brand_old = '<div class="brand"><b><span class="ai">ai</span>til</b>'
assert brand_old in body
body = body.replace(brand_old, '<div class="brand"><a href="../" class="home" title="Басты бет"><span class="ai">ai</span>til</a>')
body = body.replace("</style>", ".brand a.home{font-family:var(--f-ui);font-weight:800;font-size:22px;letter-spacing:-.3px;text-decoration:none;color:var(--ink)}\n"
                                 ".brand a.home .ai{color:var(--accent);font:inherit;letter-spacing:inherit}\n"
                                 "@media (max-width:880px){.brand a.home{font-size:19px}}\n@media (orientation:landscape) and (max-height:520px){.brand a.home{font-size:18px}}\n</style>", 1)
assert "<title>aitil</title>" in body
body = body.replace("<title>aitil</title>", "<title>НЗМ, БИЛ. Қазақ тілі – aitil</title>", 1)
head = ('<!doctype html><html lang="kk" translate="no"><head><meta charset="utf-8"><meta name="google" content="notranslate">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<meta name="description" content="НЗМ, БИЛ емтихандарына дайындық: қазақ тілі, оқу сауаттылығы. Мәтін, тест, түсініктеме, дағдылар бойынша есеп.">'
        '<meta property="og:title" content="НЗМ, БИЛ. Қазақ тілі – aitil">'
        '<meta property="og:description" content="Оқу сауаттылығы бойынша онлайн жаттықтырғыш. Автор: Қазбек Сағидолда">'
        '<meta property="og:image" content="https://aitil.kz/img/og.jpg">'
        '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>'
        '<script src="../account.js"></script>'
        '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>'
        '</head><body>')
out = root / "nzm-bil"
out.mkdir(exist_ok=True)
(out / "banks.json").write_text(banks_json, encoding="utf-8")
(root / "index.html").write_text((here / "home.html").read_text(encoding="utf-8").replace("/*__SUPABASE__*/null", json.dumps(SUPABASE)), encoding="utf-8")
(out / "index.html").write_text(head + body + "</body></html>", encoding="utf-8")
# 2а) Сынақ беті: орыс сыныптарына арналған тек 1-нұсқа (сатып алмас бұрын көріп шығуға).
#     Бетке басқа нұсқалар мүлде енгізілмейді; тіл ауыстырылса да сол бір нұсқа көрінеді. Тіркелу жоқ.
#     Алғаш ашылғанда интерфейс орысша; кейін ата-ана ауыстырған тіл сақталады (түсініктеме, кеңес сол тілде).
demo = tpl
for ph in [m for m in __import__("re").findall(r"/\*__BANK[A-Z0-9_]*__\*/null", demo)]:
    demo = demo.replace(ph, json.dumps(bank3, ensure_ascii=False).replace("</", "<\\/") if ph == "/*__BANK_L2_V2__*/null" else "null")
assert "/*__BANK" not in demo
demo_let = "let BANK = BANKS.kk[0];"
assert demo.count(demo_let) == 1
demo = demo.replace(demo_let, "BANKS.kk = BANKS.ru; " + demo_let)
# Тіркелусіз: Supabase қосылмайды, кіру терезесі шықпайды, нәтиже тек браузерде сақталады.
# Бет нұсқалар тізімінсіз, бірден тесттен ашылады; «ЖИ» белгісі көрсетілмейді.
assert demo.count('let view="landing";') == 1 and demo.count("if(!(IS_TEACHER || !sb)) return \"\";") == 1
demo = demo.replace('let view="landing";', 'let view="practice";')
demo = demo.replace("if(!(IS_TEACHER || !sb)) return \"\";", "return \"\";")
demo = demo.replace(brand_old, '<div class="brand"><a href="../../" class="home" title="Басты бет"><span class="ai">ai</span>til</a>')
demo = demo.replace("</style>", ".brand a.home{font-family:var(--f-ui);font-weight:800;font-size:22px;letter-spacing:-.3px;text-decoration:none;color:var(--ink)}\n"
                                 ".brand a.home .ai{color:var(--accent);font:inherit;letter-spacing:inherit}\n"
                                 "@media (max-width:880px){.brand a.home{font-size:19px}}\n@media (orientation:landscape) and (max-height:520px){.brand a.home{font-size:18px}}\n</style>", 1)
demo = demo.replace("<title>aitil</title>", "<title>НЗМ, БИЛ. Қазақ тілі – aitil</title>", 1)
demo_head = head.replace('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script><script src="../account.js"></script>', '').replace('<html lang="kk"', '<html lang="ru"').replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="noindex"><script>try{if(!localStorage.getItem("tilkz-probnyi")){localStorage.setItem("tilkz-lang","ru");localStorage.setItem("tilkz-probnyi","1")}}catch(e){}</script>', 1)
(out / "probnyi").mkdir(exist_ok=True)
(out / "probnyi" / "index.html").write_text(demo_head + demo + "</body></html>", encoding="utf-8")
# 2в) Тегін диагностикалық тест (Facebook жарнамасы → WhatsApp): тіркелусіз, 10 сұрақ, content/diag_v3.json
diag = json.loads((root / "content" / "diag_v3.json").read_text(encoding="utf-8"))
dt = (here / "tegin-test.html").read_text(encoding="utf-8")
assert dt.count("/*__DIAG__*/null") == 1
dt = dt.replace("/*__DIAG__*/null", json.dumps(diag, ensure_ascii=False).replace("</", "<\\/"))
assert dt.count("/*__SUPABASE__*/null") == 1
dt = dt.replace("/*__SUPABASE__*/null", json.dumps(SUPABASE))
(out / "tegin-test").mkdir(exist_ok=True)
(out / "tegin-test" / "index.html").write_text(dt, encoding="utf-8")
# 2б) Құпиялық саясаты
(root / "privacy").mkdir(exist_ok=True)
shutil.copyfile(here / "privacy.html", root / "privacy" / "index.html")

# 3) Мұғалім кабинеті
banks_all = [bank, bank4, bank5, bank2, bank3] + [extra[s] for s in ("L1_V4","L1_V5","L1_V6","L1_V7","L1_V8","L1_V9","L1_V10","L1_V11","L1_V12","L2_V3","L2_V4","L2_V5","L2_V6","L2_V7","L2_V8","L2_V9","L2_V10","L2_V11","L2_V12") if extra[s]]   # бірінші тіл: 1, 2, 3-нұсқа; екінші тіл: 1, 2-нұсқа
# «Қазақша. Старт»: әр сабақтың үй тапсырмасы content/kz0-hwN.json файлында
kz0_hw = [json.loads(f.read_text(encoding="utf-8")) for f in sorted((root / "content").glob("kz0-hw*.json"), key=lambda f: int(f.stem[6:]))]
def hw_bank(hw):
    """Үй тапсырмасы мұғалім кабинетінде нұсқа сияқты көрінуі үшін: әр тапсырма – бір «сұрақ»"""
    items, n = [], 0
    for r in hw["rounds"]:
        for it in r["items"]:
            n += 1
            if "words" in it and isinstance(it.get("words"), list) and it["words"] and isinstance(it["words"][0], dict):
                ans = ", ".join(w["w"] for w in it["words"])
            elif "parts" in it:
                ans = "".join(x if isinstance(x, str) else x["a"] for x in it["parts"]).replace("\n", " ")
            elif "t" in it and "w" in it and isinstance(it["t"], list):
                ans = ", ".join(it["w"][i] for i in it["t"])
            elif "steps" in it:
                ans = " → ".join(x["a"] for x in it["steps"])
            elif "chips" in it:
                ans = "; ".join(f"{c[0]} → {it['bins'][c[1]]}" for c in it["chips"])
            elif "pairs" in it:
                ans = "; ".join(f"{x[0]} — {x[1]}" for x in it["pairs"])
            else:
                ans = it.get("full") or (" ".join(it["a"]) if isinstance(it["a"], list) else it["a"])
            stem = r["title"] + ": " + (it.get("p") or it.get("pic") or "")
            items.append({"id": it["id"], "number": n, "stem": stem, "options": {"✓": ans}, "key": "✓", "skill": it.get("skill", r["skill"]), "level": 1})
    return {"bank_id": hw["bank_id"], "track": "kz0", "label": "Қазақша. Старт · " + hw["title"], "skills": hw["skills"], "items": items, "texts": []}
banks_all = banks_all + [hw_bank(h) for h in kz0_hw]
# «Оқы. Түсін. Мазмұнда.»: әр сабақ мұғалім кабинетінде бір «нұсқа» болып көрінеді (web/oqy-lessons/N.json)
OQ_SKILLS = {"O1": "Мәтіннен ақпарат табу", "O2": "Жай қорытынды жасау", "O3": "Түсіндіру, біріктіру", "O4": "Бағалау",
             "O5": "Мазмұндау (5 белгінің кемінде 4-і)", "O6": "Ыстық оқу: мақсатқа жетті", "O7": "Суық оқу: мақсатқа жетті"}
def oqy_bank(L):
    n, p = L["n"], f"oqy{L['n']}-"
    items = [{"id": p + "cold", "number": 1, "stem": f"Суық оқу, 1 минут (мақсат: {L['goal']} сөз/мин)", "options": {}, "key": "", "skill": "O7", "level": n, "metric": True},
             {"id": p + "hot", "number": 2, "stem": f"Ыстық оқу, 1 минут (мақсат: {L['goal']} сөз/мин)", "options": {}, "key": "", "skill": "O6", "level": n, "metric": True}]
    for i, q in enumerate(L["quiz"]):
        items.append({"id": p + f"q{i+1}", "number": 3 + i, "stem": q["q"], "options": {str(j): o for j, o in enumerate(q.get("o") or q.get("items"))},
                      "key": str(q["a"]) if "a" in q else "-".join(str(j + 1) for j in range(len(q["items"]))), "skill": q.get("skill") or ["O1", "O2", "O3", "O4"][i], "level": n})
    items.append({"id": p + "retell", "number": 3 + len(L["quiz"]), "stem": "Мазмұндау: үлкен кісі белгілеген тұстар", "options": {}, "key": "", "skill": "O5", "level": n, "metric": True})
    return {"bank_id": f"oqy-{n}", "track": "oqy", "label": f"Оқы. Түсін. Мазмұнда. · {n}-сабақ «{L['title']}»", "skills": OQ_SKILLS, "items": items, "texts": []}
oqy_lessons = [json.loads(f.read_text(encoding="utf-8")) for f in sorted((here / "oqy-lessons").glob("*.json"), key=lambda x: int(x.stem))]
banks_all = banks_all + [oqy_bank(L) for L in oqy_lessons]
# «Сөз астары»: сабақтағы 8 сұрақ және үй тапсырмасы (Шатасбаймен жарыс) – екі бөлек «нұсқа» (content/astar-N.json)
astar = [json.loads(f.read_text(encoding="utf-8")) for f in sorted((root / "content").glob("astar-*.json"), key=lambda f: int(f.stem[6:]))]
def astar_items(src):
    out = []
    for i, it in enumerate(src):
        stem = " ".join(x for x in (" / ".join(it.get("pair", [])), it.get("s", ""), it.get("q", "")) if x) or it["id"]
        out.append({"id": it["id"], "number": i + 1, "stem": stem, "options": dict(zip("ABCD", it["o"])), "key": "ABCD"[it["a"]], "skill": it["skill"], "level": 1})
    return out
for L in astar:
    name = f"Сөз астары · {L['n']}-сабақ «{L['title']}»"
    hw_items = [it for r in L["hw"]["rounds"] for it in r["items"]]
    banks_all.append({"bank_id": L["bank_id"], "track": "astar", "label": name, "skills": L["skills"], "items": astar_items(L.get("test") or [q for s in L["steps"] if s["type"] == "ask" for q in s["items"]]), "texts": []})
    banks_all.append({"bank_id": L["hw_bank_id"], "track": "astar", "label": name + ", үй тапсырмасы", "skills": L["skills"], "items": astar_items(hw_items), "texts": []})
# үй тапсырмасының бұрынғы нұсқалары: оқушының ескі нәтижесі кабинетте өз сұрағымен көрінуі үшін
for f in sorted((root / "content" / "astar-arhiv").glob("*.json")):
    A = json.loads(f.read_text(encoding="utf-8"))
    banks_all.append({"bank_id": A["bank_id"], "track": "astar", "label": f"Сөз астары · {A['n']}-сабақ «{A['title']}», үй тапсырмасы (алғашқы нұсқа)", "skills": A["skills"], "items": astar_items(A["items"]), "texts": []})
tt = (here / "teacher.template.html").read_text(encoding="utf-8")
assert tt.count("/*__BANKS__*/[]") == 1 and tt.count("/*__SUPABASE__*/null") == 1
tt = tt.replace("/*__BANKS__*/[]", json.dumps(banks_all, ensure_ascii=False).replace("</", "<\\/"))
tt = tt.replace("/*__SUPABASE__*/null", json.dumps(SUPABASE))
assert tt.count("/*__BANKS__*/") == 0
tout = root / "mugalim"
tout.mkdir(exist_ok=True)
(tout / "index.html").write_text(tt, encoding="utf-8")
# 4) «Мемлекеттік қызметтегі қазақ тілі» тренажері: сабақтың мазмұны JSON-нан өзгеріссіз енгізіледі
gov_lessons = [json.loads((root / "content" / fn).read_text(encoding="utf-8")) for fn in ("gov-kz-L1-refusal-v1.json", "gov-kz-L2-journalist-v1.json")]
gt = (here / "gov.template.html").read_text(encoding="utf-8")
assert gt.count("/*__LESSONS__*/null") == 1 and gt.count("/*__SUPABASE__*/null") == 1
gt = gt.replace("/*__LESSONS__*/null", json.dumps(gov_lessons, ensure_ascii=False).replace("</", "<\\/"))
gt = gt.replace("/*__SUPABASE__*/null", json.dumps(SUPABASE))
gout = root / "gov"
gout.mkdir(exist_ok=True)
(gout / "index.html").write_text(gt, encoding="utf-8")
# 5) «Қазақша. Старт» курсы (тек орысша беттен ашылады)
(root / "kz0").mkdir(parents=True, exist_ok=True)
k0 = (here / "kz0.html").read_text(encoding="utf-8")
assert k0.count("/*__SUPABASE__*/null") == 1
(root / "kz0" / "index.html").write_text(k0.replace("/*__SUPABASE__*/null", json.dumps(SUPABASE)), encoding="utf-8")
# Әр сабақ: content/kz0-hwN.json (үй тапсырмасы) + web/kz0-slidesN.html (презентацияның оқушы нұсқасы)
hwt = (here / "kz0-hw.template.html").read_text(encoding="utf-8")
assert hwt.count("/*__HW__*/null") == 1 and hwt.count("/*__SUPABASE__*/null") == 1
for hw in kz0_hw:
    n = hw["meta"]["n"]
    d = root / "kz0" / str(n)
    (d / "slides").mkdir(parents=True, exist_ok=True)
    ht = (hwt.replace("/*__HW__*/null", json.dumps(hw, ensure_ascii=False).replace("</", "<\\/"))
             .replace("/*__SUPABASE__*/null", json.dumps(SUPABASE))
             .replace("/*__T_TITLE__*/", html.escape(hw["meta"]["title"]))
             .replace("/*__T_DESC__*/", html.escape(hw["meta"]["desc"])))
    (d / "index.html").write_text(ht, encoding="utf-8")
    shutil.copyfile(here / f"kz0-slides{n}.html", d / "slides" / "index.html")
# 6) «Оқы. Түсін. Мазмұнда.» – 2–5-сыныпқа арналған оқу тренажері
#    web/oqy.html – курс беті; web/oqy-lesson.html – сабақ үлгісі; web/oqy-lessons/N.json – әр сабақтың мазмұны
import json as _json, html as _html
(root / "oqy").mkdir(exist_ok=True)
(root / "oqy" / "index.html").write_text((here / "oqy.html").read_text(encoding="utf-8").replace("/*__SUPABASE__*/null", json.dumps(SUPABASE)), encoding="utf-8")
_tpl = (here / "oqy-lesson.html").read_text(encoding="utf-8")
for f in sorted((here / "oqy-lessons").glob("*.json"), key=lambda x: int(x.stem)):
    L = _json.loads(f.read_text(encoding="utf-8"))
    page = (_tpl.replace("/*LESSON*/", _json.dumps(L, ensure_ascii=False).replace("</", "<\\/"))
                .replace("{{TITLE}}", _html.escape(L["title"]))
                .replace("{{DESC}}", _html.escape(L["desc"]))
                .replace("{{N}}", str(L["n"]))
                .replace("/*__SUPABASE__*/null", json.dumps(SUPABASE)))
    d = root / "oqy" / str(L["n"])
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(page, encoding="utf-8")
# 7) «НЗМ, БИЛ. Қазақ тілі» видеокурсы – бет қана; сабақтардың мазмұны жабық дерекқорда (supabase/008_video_course.sql)
(root / "video").mkdir(exist_ok=True)
(root / "video" / "index.html").write_text((here / "video.html").read_text(encoding="utf-8").replace("/*__SUPABASE__*/null", json.dumps(SUPABASE)), encoding="utf-8")
# 8) «Сөз астары» – мәтінді түсіну курсы (НЗМ, БИЛ): web/astar/ үлгілері + content/astar-N.json
_ad = here / "astar"
(root / "astar").mkdir(exist_ok=True)
(root / "astar" / "index.html").write_text((_ad / "index.html").read_text(encoding="utf-8").replace("/*__SUPABASE__*/null", json.dumps(SUPABASE)), encoding="utf-8")
_css = (_ad / "style.css").read_text(encoding="utf-8")
_js = (_ad / "core.js").read_text(encoding="utf-8").replace("/*__SUPABASE__*/null", json.dumps(SUPABASE))
for L in astar:
    for src, d in (("lesson.html", root / "astar" / str(L["n"])), ("uy.html", root / "astar" / str(L["n"]) / "uy")):
        page = (_ad / src).read_text(encoding="utf-8")
        assert page.count("/*__LESSON__*/null") == 1 and page.count("/*__CSS__*/") == 1 and page.count("/*__JS__*/") == 1
        page = (page.replace("/*__CSS__*/", _css).replace("/*__JS__*/", _js)
                    .replace("/*__LESSON__*/null", json.dumps(L, ensure_ascii=False).replace("</", "<\\/"))
                    .replace("{{TITLE}}", html.escape(L["title"])).replace("{{DESC}}", html.escape(L["desc"])).replace("{{N}}", str(L["n"])))
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(page, encoding="utf-8")
print("ok", root / "index.html", out / "index.html", tout / "index.html", gout / "index.html")
