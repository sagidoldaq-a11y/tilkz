# «Сөз астары» тексергіші: python3 web/astar/check_gloss.py
#  1) сабақтағы әр қазақша сөздің аудармасы бар ма; 2) жабылатын тіркестер (hide) табыла ма;
#  3) үй тапсырмасында сабақта өтпеген сөз қалған жоқ па; 4) texts.*.words мәтіндегі барлық сөзді қамти ма
import json, os, pathlib, re, sys
W = re.compile(r"[\w-]+"); V = "-v" in sys.argv
words = lambda s: [w.lower() for w in W.findall(s.replace("____", " "))]
root = lambda a, b: a == b or (len(os.path.commonprefix([a, b])) >= max(3, min(len(a), len(b)) - 2))
seen = set()
for f in sorted((pathlib.Path(__file__).parents[2] / "content").glob("astar-*.json"), key=lambda f: int(f.stem[6:])):
    L = json.loads(f.read_text(encoding="utf-8")); G = L.get("gloss", {}); T = ([L["text"]] if "text" in L else []) + list(L.get("texts", {}).values())
    les = [L["title"]] + [x for t in T for x in ([] if "ru" in t else [t["title"]]) + t["body"]] + [x for q in L.get("test", []) for x in (q["q"], q["ev"], *q["o"])]
    drill = []
    for s in L["steps"]:
        les += [s[k] for k in ("sentence", "q") if k in s] + s.get("o", []) + (s["text"] if isinstance(s.get("text"), list) else [])
        les += [w[k] for w in s.get("ways", []) for k in ("from", "to")] + [x for p in s.get("pairs", []) for x in p[:2]] + [x for c in s.get("cards", []) for x in c[:3]]
        if s["type"] == "say": les += [i[1] for i in s["items"]]
        elif s["type"] == "build": drill += [" ".join(i["w"]) for i in s["items"]]
        else: les += [x for i in s.get("items", []) for x in (i["q"], *i["o"], i.get("ev", ""))]
    hw = []
    for r in L["hw"]["rounds"]:
        hw += r.get("text", [])
        for i in r["items"]: hw += i.get("pair", []) + [i.get("s", "")] + ([i.get("q", "")] if r["type"] != "odd" else []) + ([] if r["type"] == "same" else i["o"])
    miss = {}; used = set()
    for s in les + hw:
        s = s.replace("____", " … "); K = [(m.group().lower(), m.start(), m.end()) for m in W.finditer(s)]; i = 0; row = []
        while i < len(K):
            for n in range(min(7, len(K) - i), 0, -1):
                k = " ".join(t[0] for t in K[i:i + n])
                if all(s[K[j][2]:K[j + 1][1]] == " " for j in range(i, i + n - 1)) and k in G: row.append(f"{k}→{G[k]}"); used.add(k); i += n; break
            else: miss[K[i][0]] = s; i += 1
        if V and row: print("    ", " | ".join(row))
    print(f.name, "аудармасыз сөз:", len(miss)); [print("  ", k, "::", v) for k, v in miss.items()]
    qs = L.get("test", []) + [i for s in L["steps"] if s["type"] in ("quiz", "ask") for i in s["items"]] + [s for s in L["steps"] if s["type"] == "trap"] + [i for r in L["hw"]["rounds"] for i in r["items"]]
    for q in qs:
        for h in q.get("hide", []):
            if h not in used: print("   hide табылмады:", h)
    for t in T:
        if "words" in t:
            have = {w for k, _ in t["words"] for w in words(k)}; lost = [w for w in dict.fromkeys(words(" ".join(t["body"]))) if not any(root(w, h) for h in have)]
            print("   ", t["title"], "жаттықтыруға кірмеген сөз:", lost or "жоқ")
    seen |= {w for s in les + drill for w in words(s)}
    new = [w for w in dict.fromkeys(w for s in hw for w in words(s)) if w not in seen]
    print("   үй тапсырмасында сабақта жоқ сөз:", [w for w in new if not any(root(w, x) for x in seen)] or "жоқ"); print("   басқа тұлғада тұрған сөз:", [w for w in new if any(root(w, x) for x in seen)])
