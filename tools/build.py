# -*- coding: utf-8 -*-
"""把 story/*.txt 编译成 data/story.js，并检查剧本错误。语法见 docs/script.md。

  python tools/build.py            正式编译：有任何错误都不生成
  python tools/build.py --draft    草稿编译：缺素材只提示，方便边写边试玩
  python tools/build.py --site 目录   正式编译，并把要发布的文件整理到这个目录（必须不存在或为空）"""
import hashlib, io, json, os, re, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KINDS = {"bg": (".webp", ".png", ".jpg", ".jpeg", ".svg", ".gif"), "audio": (".mp3", ".ogg", ".wav", ".m4a")}
KINDS["sprite"] = KINDS["cg"] = KINDS["bg"]
NAME = r"[\w-]+"          # 节点名、素材名：字母、数字、下划线、减号、中文
errs = []

def cond(s, where, known):
    out = []
    for part in s.split("&"):
        m = re.match(r"^\s*(\w+)\s*(==|!=|>=|<=|<|>)\s*(-?\d+)\s*$", part)
        if not m: errs.append("%s 条件写错：%s" % (where, s)); continue
        if m[1] not in known: errs.append("%s 变量没有声明：%s" % (where, m[1]))
        out.append([m[1], m[2], int(m[3])])
    return out

def parse(path, conf):
    fn = os.path.basename(path)
    F = {"id": os.path.splitext(fn)[0], "title": "", "sub": "", "start": "", "vars": {}, "bars": [], "clamp": {}, "ends": {}, "nodes": {}}
    cur, used = None, []                        # used：用到的素材 (种类, 名字, 位置)
    raw = open(path, encoding="utf-8-sig").read()
    def bad(w, t): errs.append("%s %s" % (w, t))
    for no, line in enumerate(raw.splitlines(), 1):
        s, w = line.strip(), "%s:%d" % (fn, no)
        if not s or s.startswith("//"): continue
        if s.startswith("# "):
            n = s[2:].strip()
            if not re.match("^%s$" % NAME, n): bad(w, "节点名只能用文字、数字、_ 和 -：" + n)
            if n in F["nodes"]: bad(w, "节点名重复：" + n)
            cur = F["nodes"][n] = []; continue
        c, _, a = s[1:].partition(" ") if s.startswith("@") else ("", "", ""); a = a.strip()
        if c in ("title", "sub", "start", "id"): F[c] = a; continue
        if c == "var":
            m = re.match(r"^(\w+)\s*=\s*(-?\d+)\s*(.*)$", a)
            if not m: bad(w, "@var 写错：" + a); continue
            F["vars"][m[1]] = int(m[2])
            if m[3]: F["bars"].append([m[1], m[3]])
            continue
        if c == "clamp":
            m = re.match(r"^(\w+) (-?\d+) (-?\d+)$", a)
            if m: F["clamp"][m[1]] = [int(m[2]), int(m[3])]
            else: bad(w, "@clamp 写错：" + a)
            continue
        if c == "end":
            m = re.match(r"^(%s) (.+?)\s*(?:\|\s*(.*))?$" % NAME, a)
            if m: F["ends"][m[1]] = [m[2], m[3] or ""]
            else: bad(w, "@end 写错：" + a)
            continue
        if cur is None: bad(w, "这一行要写在某个节点（# 名字）下面：" + s); continue
        if s.startswith("? "):
            m = re.match(r"^\? (.+?) -> (%s)((?:\s*\[[^\]]+\])*)$" % NAME, s)
            if not m: bad(w, "选项写错：" + s); continue
            o = {"t": m[1], "to": m[2]}
            for k, v in re.findall(r"\[(\w+) ([^\]]+)\]", m[3]):
                if k == "if": o["if"] = cond(v, w, F["vars"])
                elif k == "lock": o["lock"] = v
                else: bad(w, "选项后面只能写 [if …] 和 [lock …]：" + k)
            if "lock" in o and "if" not in o: bad(w, "[lock] 要和 [if] 一起用")
            if not cur or cur[-1][0] != "menu": cur.append(["menu", "", []])
            cur[-1][2].append(o); continue
        if c:
            if c in ("goto", "finish"):
                if c == "finish" and a not in F["ends"]: bad(w, "没有声明这个结局：" + a)
                cur.append([c, a])
            elif c in ("note", "menu"): cur.append([c, a] if c == "note" else ["menu", a, []])
            elif c == "bg": cur.append(["bg", a]); used += [("bg", a, w)] if a != "black" else []
            elif c == "show":
                m = re.match(r"^(left|right) (%s)$" % NAME, a)
                if not m: bad(w, "@show 写错：" + a); continue
                x = None if m[2] == "-" else m[2]; cur.append(["show", m[1], x]); used += [("sprite", x, w)] if x else []
            elif c == "cg":
                p = a.split(); x = None if not p or p[0] == "off" else p[0]
                cur.append(["cg", x, "pan" in p[1:]]); used += [("cg", x, w)] if x else []
            elif c == "anim":
                m = re.match(r"^(%s?) (\d+)-(\d+)(?: (\d+))?( loop)?$" % NAME, a)
                if not m: bad(w, "@anim 写错：" + a); continue
                fs = ["%s%0*d" % (m[1], len(m[2]), i) for i in range(int(m[2]), int(m[3]) + 1)]
                cur.append(["anim", fs, int(m[4] or 90), bool(m[5])]); used += [("cg", x, w) for x in fs]
            elif c in ("se", "bgm"): cur.append([c, a]); used += [("audio", a, w)] if a != "off" else []
            elif c == "if":
                m = re.match(r"^(.+?) -> (%s)$" % NAME, a)
                if m: cur.append(["if", cond(m[1], w, F["vars"]), m[2]])
                else: bad(w, "@if 写错：" + a)
            elif c == "set":
                m = re.match(r"^(\w+)\s*(\+=|-=|=)\s*(-?\w+)$", a)
                if not m or m[1] not in F["vars"]: bad(w, "@set 写错，或变量没有声明：" + a); continue
                v = int(m[3]) if re.match(r"^-?\d+$", m[3]) else m[3]
                if isinstance(v, str) and v not in F["vars"]: bad(w, "变量没有声明：" + v)
                cur.append(["set", m[1], m[2], v])
            else: bad(w, "没有这个指令：@" + c)
            continue
        m = re.match(r"^([^\s：“\[]{1,16})(?:\[(%s)\])?：(.+)$" % NAME, s)
        if m and m[1] in conf["speakers"]:
            sp = conf["speakers"][m[1]] or {}; ex = None
            if m[2]:
                x = "%s_%s" % (sp.get("sprite", m[1]), m[2]); ex = [sp.get("side", "right"), x]; used.append(("sprite", x, w))
            cur.append(["say", m[1], m[3], ex])
        elif m and m[2]: bad(w, "config.json 里没有登记这个说话人：" + m[1])
        elif any(s.startswith(n + "[") for n in conf["speakers"]): bad(w, "说话人写错，应该是 名字[表情]：文字 —— " + s)
        else: cur.append(["say", "", s, None])
    if not F["nodes"]: bad(fn, "没有任何节点"); return F, used
    F["start"] = F["start"] or next(iter(F["nodes"]))
    if F["start"] not in F["nodes"]: bad(fn, "@start 指向不存在的节点：" + F["start"])
    # 检查跳转、断头和走不到的节点
    links = {}
    for n, ops in F["nodes"].items():
        L = links[n] = []
        for i, op in enumerate(ops):
            if op[0] == "goto": L.append(op[1])
            elif op[0] == "if": L.append(op[2])
            elif op[0] == "menu":
                L += [o["to"] for o in op[2]]
                if not op[2]: bad(fn, "节点 %s 的菜单没有选项" % n)
                elif all("if" in o for o in op[2]): bad(fn, "节点 %s 的选项全都带条件，可能没得选" % n)
            if op[0] in ("goto", "menu", "finish") and i < len(ops) - 1: bad(fn, "节点 %s 在 %s 后面还有内容，永远不会显示" % (n, {"goto": "@goto", "menu": "选项", "finish": "@finish"}[op[0]])); break
        if not ops or ops[-1][0] not in ("goto", "menu", "finish"): bad(fn, "节点 %s 结尾没有 @goto、选项或 @finish" % n)
        for t in L:
            if t not in F["nodes"]: bad(fn, "节点 %s 跳到不存在的 %s" % (n, t))
    seen, todo = set(), [F["start"]]
    while todo:
        n = todo.pop()
        if n not in seen and n in links: seen.add(n); todo += links[n]
    for n in F["nodes"]:
        if n not in seen: bad(fn, "没有任何选项通向节点 " + n)
    F["ver"] = hashlib.md5(raw.encode("utf-8")).hexdigest()[:8]
    return F, used

def find(kind, name):
    for e in KINDS[kind]:
        if os.path.isfile(os.path.join(ROOT, "assets", kind, name + e)): return "assets/%s/%s%s" % (kind, name, e)

def gallery(chapters, conf, files):
    """收集剧本里出现过的全屏图和动画，按出现顺序排。设置写在 config.json 的 gallery 里"""
    g = conf.pop("gallery", {})
    if g is False: return []
    for k in g:
        if k not in ("titles", "hide", "extra", "unlockAll"): errs.append("config.json 的 gallery 里没有这个设置：" + k)
    titles, hide, P, known = g.get("titles", {}), set(g.get("hide", [])), {}, set()
    for F in chapters:
        for ops in F["nodes"].values():
            for o in ops:
                if o[0] == "cg" and o[1]: i, name, fs, ms = o[1], o[1], [o[1]], 0
                elif o[0] == "anim": i, name, fs, ms = o[1][0] + "~" + o[1][-1], re.sub(r"\d+$", "", o[1][0]) or o[1][0], o[1], o[2]
                else: continue
                known.add(name)
                if name in hide or not all("cg/" + f in files for f in fs): continue
                p = P.setdefault(i, {"id": i, "title": titles.get(name, name), "chapters": [], "frames": fs, "ms": ms})
                if F["id"] not in p["chapters"]: p["chapters"].append(F["id"])
    for name in g.get("extra", []):      # 剧本里没用到的图，例如设定稿，一开始就能看
        known.add(name); f = find("cg", name)
        if not f: errs.append("config.json 的 gallery.extra 缺图：assets/cg/" + name); continue
        files["cg/" + name] = f
        P.setdefault(name, {"id": name, "title": titles.get(name, name), "chapters": [], "frames": [name], "ms": 0})["open"] = True
    for name in list(titles) + list(hide):
        if name not in known: errs.append("config.json 的 gallery 提到了没用过的图：" + name)
    if g.get("unlockAll"):
        for p in P.values(): p["open"] = True
    return list(P.values())

def listing(base, paths):
    """发布清单：每个文件的指纹和大小，给离线下载和检查更新用"""
    files = {}
    for p in sorted(paths):
        b = open(os.path.join(base, *p.split("/")), "rb").read(); files[p] = [hashlib.sha256(b).hexdigest()[:16], len(b)]
    # 版本号只看内容；index.html 里会写进版本号，所以不算它
    ver = hashlib.sha256(json.dumps({k: v[0] for k, v in files.items() if k != "index.html"}).encode()).hexdigest()[:8]
    return ver, files

def publish(conf, files, site):
    write = lambda p, s: open(p, "w", encoding="utf-8", newline="\n").write(s)
    icons = [n for n in (192, 512) if os.path.isfile(os.path.join(ROOT, "icons", "icon-%d.png" % n))]
    write(os.path.join(ROOT, "manifest.json"), json.dumps({"name": conf.get("title", ""), "short_name": conf.get("title", ""), "id": "./", "start_url": "./", "scope": "./",
        "display": "standalone", "background_color": "#10101c", "theme_color": "#10101c",
        "icons": [{"src": "icons/icon-%d.png" % n, "sizes": "%dx%d" % (n, n), "type": "image/png"} for n in icons]}, ensure_ascii=False, indent=2) + "\n")
    paths = {"index.html", "data/story.js", "manifest.json"} | set(files.values())
    for d in ("engine", "icons"):
        if os.path.isdir(os.path.join(ROOT, d)): paths |= {d + "/" + f for f in os.listdir(os.path.join(ROOT, d)) if not f.startswith(".")}
    base = ROOT
    if site:
        base = os.path.abspath(site)
        if os.path.isdir(base) and os.listdir(base): print("目录不是空的，没有整理：" + base); return 1
        for p in paths | {"sw.js"}:
            to = os.path.join(base, *p.split("/")); os.makedirs(os.path.dirname(to), exist_ok=True); shutil.copyfile(os.path.join(ROOT, *p.split("/")), to)
        # 给引擎和剧本的地址加版本号，更新后浏览器不会继续用缓存里的旧文件
        ver, _ = listing(base, paths); h = open(os.path.join(base, "index.html"), encoding="utf-8").read()
        h = re.sub(r'((?:src|href)="(?:engine|data)/[\w./-]+)"', r'\1?v=%s"' % ver, h).replace("</title>", '</title>\n<meta name="story-version" content="%s">' % ver, 1)
        write(os.path.join(base, "index.html"), h)
    ver, got = listing(base, paths)
    write(os.path.join(base, "data", "files.json"), json.dumps({"version": ver, "files": got}, indent=0) + "\n")
    print("版本 %s，离线文件 %d 个，共 %.1f MB%s" % (ver, len(got), sum(v[1] for v in got.values()) / 1e6, "，已整理到 " + site if site else "")); return 0

def main():
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    src, draft = os.path.join(ROOT, "story"), "--draft" in sys.argv
    conf = json.load(open(os.path.join(src, "config.json"), encoding="utf-8-sig")); conf.setdefault("speakers", {})
    if not re.match(r"^[\w-]+$", conf.get("id", "")): errs.append("config.json 要有 id（字母、数字、- 和 _），存档靠它区分不同的故事")
    if conf.get("player") and conf["player"] not in conf["speakers"]: errs.append("config.json 的 player 要在 speakers 里登记：" + conf["player"])
    chapters, files, lack = [], {}, {}
    for f in sorted(os.listdir(src)):
        if not f.endswith(".txt"): continue
        F, used = parse(os.path.join(src, f), conf); chapters.append(F)
        for kind, name, w in used:
            p = find(kind, name)
            if p: files[kind + "/" + name] = p
            else: lack.setdefault("assets/%s/%s" % (kind, name), w)
    ids = [F["id"] for F in chapters]
    if not chapters: errs.append("story 文件夹里没有 .txt")
    if len(set(ids)) < len(ids): errs.append("章节 id 重复：" + "、".join(ids))
    pics = gallery(chapters, conf, files)
    miss = ["%s 缺素材：%s（%s）" % (w, k, " / ".join(KINDS[k.split("/")[1]])) for k, w in lack.items()]
    if not draft: errs.extend(miss)
    if errs:
        print("\n".join(errs)); print("共 %d 个错误，没有生成 data/story.js" % len(errs)); return 1
    if miss: print("\n".join(miss)); print("草稿模式：缺 %d 个素材，先不管" % len(miss))
    data = {**conf, "chapters": chapters, "files": files, "gallery": pics}
    os.makedirs(os.path.join(ROOT, "data"), exist_ok=True)
    with open(os.path.join(ROOT, "data", "story.js"), "w", encoding="utf-8", newline="\n") as fp:
        fp.write("/* 由 tools/build.py 生成，不要手改 */\nwindow.STORY = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    for F in chapters:
        n = [o for ops in F["nodes"].values() for o in ops]
        print("%s %s：节点 %d，文字 %d 句，选项 %d 个，结局 %d 个" % (F["id"], F["title"], len(F["nodes"]), sum(o[0] == "say" for o in n), sum(len(o[2]) for o in n if o[0] == "menu"), len(F["ends"])))
    print("CG 图库 %d 项，素材 %d 个。OK" % (len(pics), len(files)))
    return publish(conf, files, sys.argv[sys.argv.index("--site") + 1] if "--site" in sys.argv else None)
if __name__ == "__main__": sys.exit(main())
