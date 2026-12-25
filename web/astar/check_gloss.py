# «Сөз астары»: сабақтағы әр қазақша сөздің аудармасы бар-жоғын тексереді. Іске қосу: python3 web/astar/check_gloss.py
import json, os, pathlib, re
W = re.compile(r"[\w-]+")
for f in sorted((pathlib.Path(__file__).parents[2] / "content").glob("astar-*.json")):
    L = json.loads(f.read_text(encoding="utf-8")); G = L.get("gloss", {}); S = [L["title"], L["text"]["title"], *L["text"]["body"]]
    for q in L["test"]: S += [q["q"], q["ev"], *q["o"]]
    for s in L["steps"]:
        S += [s[k] for k in ("sentence", "q") if k in s] + s.get("o", []) + s.get("text", [])
        S += [w[k] for w in s.get("ways", []) for k in ("from", "to")] + [x for p in s.get("pairs", []) for x in p[:2]] + [x for c in s.get("cards", []) for x in c[:3]]
        for i in s.get("items", []): S += [i["q"], *i["o"]]
    for r in L["hw"]["rounds"]:
        S += r.get("text", [])
        for i in r["items"]: S += i.get("pair", []) + [i.get("s", "")] + ([i["q"]] if "q" in i and r["type"] != "odd" else []) + ([] if r["type"] == "same" else i["o"])
    miss = {}
    for s in S:
        s = s.replace("____", " … "); T = [(m.group().lower(), m.start(), m.end()) for m in W.finditer(s)]; i = 0
        while i < len(T):
            for n in range(min(7, len(T) - i), 0, -1):
                if all(s[T[k][2]:T[k + 1][1]] == " " for k in range(i, i + n - 1)) and " ".join(t[0] for t in T[i:i + n]) in G: i += n; break
            else: miss[T[i][0]] = s; i += 1
    print(f.name, "аудармасыз сөз:", len(miss)); [print("  ", k, "::", v) for k, v in miss.items()]
    for q in L["test"] + [i for s in L["steps"] for i in s.get("items", [])] + [s for s in L["steps"] if s["type"] == "trap"] + [i for r in L["hw"]["rounds"] for i in r["items"]]:
        for h in q.get("hide", []):
            if h not in G or not any(h in s.lower() for s in S): print("   hide табылмады:", h)
    # үй тапсырмасында тек сабақта өткен сөздер болуы керек (түбірі бойынша салыстырады; кісі аттарын есептемегенде)
    hw = []
    for r in L["hw"]["rounds"]:
        hw += r.get("text", [])
        for i in r["items"]: hw += i.get("pair", []) + [i.get("s", "")] + ([i.get("q", "")] if r["type"] != "odd" else []) + ([] if r["type"] == "same" else i["o"])
    les = [L["title"], *L["text"]["body"]] + [x for q in L["test"] for x in (q["q"], *q["o"])]
    for s in L["steps"]:
        les += [s[k] for k in ("sentence", "q") if k in s] + s.get("o", []) + s.get("text", []) + [w[k] for w in s.get("ways", []) for k in ("from", "to")] + [x for p in s.get("pairs", []) for x in p[:2]] + [x for c in s.get("cards", []) for x in c[:3]] + [x for i in s.get("items", []) for x in (i["q"], *i["o"])]
    lw = {w.lower() for s in les for w in W.findall(s)}
    root = lambda a, b: a == b or (len(os.path.commonprefix([a, b])) >= max(3, min(len(a), len(b)) - 2))
    new = {}
    for s in hw:
        for w in W.findall(s.replace("____", " ")):
            m = [x for x in lw if root(w.lower(), x)]
            if w.lower() not in lw: new[w.lower()] = m[:3]
    print("  сабақта жоқ сөз:", [w for w, m in new.items() if not m] or "жоқ"); print("  сабақтағы сөздің басқа тұлғасы:", {w: m for w, m in new.items() if m})
