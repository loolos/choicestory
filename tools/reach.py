# -*- coding: utf-8 -*-
"""节点可达测试：只看结构，不看文字和图片。
从每章开头出发，把能选的选项都选一遍，为每个节点找一条真实可走的选项路线。

  python tools/reach.py            测所有章节
  python tools/reach.py 01 02      只测这几章
  python tools/reach.py 01 --path 节点名    打印走到这个节点要选什么
  python tools/reach.py --json 文件         把每个节点的路线写成文件（浏览器测试用）

检查：1 每个节点都能到；2 节点里的每一步（文字、换图、改变量）都会执行；3 每个选项都能被选中；
      4 任何时候都有能选的选项，不会卡死；5 自动跳转不会死循环；6 每个节点之后都还能走到某个结局。
有一条不过就返回失败。"""
import collections, heapq, itertools, io, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CMP = {"==": lambda a, b: a == b, "!=": lambda a, b: a != b, ">=": lambda a, b: a >= b,
       "<=": lambda a, b: a <= b, ">": lambda a, b: a > b, "<": lambda a, b: a < b}
LIMIT = 60000       # 第一轮最多试这么多种局面
AIM = 30000         # 第二轮：每个没走到的目标最多再试这么多种

ORDERS = 24         # 凑条件最多换几种顺序

def load():
    s = open(os.path.join(ROOT, "data", "story.js"), encoding="utf-8").read()
    return json.loads(s[s.index("window.STORY = ") + 15:].rstrip().rstrip(";"))["chapters"]

def explore(F):
    N, names = F["nodes"], list(F["vars"])
    ok = lambda c, v: all(CMP[o](v[k], n) for k, o, n in (c or []))
    ops, opts = set(), set()                # 执行过的步骤；选中过的选项
    way = {}                                # way[选项] = 第一次选它时的局面编号
    via = {}                                # via[节点] = 第一次是从哪个节点、凭什么条件来的
    first, info, bugs = {}, [], []          # first[节点] = 第一次到达时的局面编号
    def run(lab, v, me, came=(None, None)):
        """从节点开头走到下一个菜单或结局。返回 (节点, 位置)，结局返回 None"""
        ip, hops = 0, 0
        while True:
            if ip == 0:
                if lab not in first: first[lab] = me; via[lab] = came
                hops += 1
                if hops > 500: bugs.append("自动跳转死循环：" + lab); return None
            if ip >= len(N[lab]): bugs.append("节点走到底没有去处：" + lab); return None
            op = N[lab][ip]; ops.add((lab, ip)); c = op[0]
            if c == "menu": return lab, ip
            if c == "finish": return None
            if c == "goto": came = (lab, None); lab, ip = op[1], 0; continue
            if c == "if" and ok(op[1], v): came = (lab, op[1]); lab, ip = op[2], 0; continue
            if c == "set":
                x = v[op[3]] if isinstance(op[3], str) else op[3]
                x = x if op[2] == "=" else v[op[1]] + (x if op[2] == "+=" else -x)
                lim = F.get("clamp", {}).get(op[1])
                v[op[1]] = max(lim[0], min(lim[1], x)) if lim else x
            ip += 1
    seen, heap, times = set(), [], {}
    # 针对性查找时，除了目标自己的条件，还要盯着影响全局的变量。盯太少会漏，盯太多会慢，所以准备几组依次试
    count = collections.Counter(q[0] for n in N.values() for o in n for c in ([o[1]] if o[0] == "if" else [x.get("if") for x in o[2]] if o[0] == "menu" else []) for q in c or [])
    top = [k for k, _ in count.most_common()]
    moving = collections.Counter(o[1] for n in N.values() for o in n if o[0] == "set")       # 经常被改的变量
    watch = []
    for w in ({k for k, _ in moving.most_common(3)}, set(top[:3]), {k for k, _ in moving.most_common(6)}, set(top[:8])):
        if w not in watch: watch.append(w)
    allops = {(k, i) for k, n in N.items() for i in range(len(n))}
    allopts = {(k, i, j) for k, n in N.items() for i, o in enumerate(n) if o[0] == "menu" for j in range(len(o[2]))}
    def arrive(lab, v, parent, pick, came=(None, None)):
        me = len(info); info.append((parent, pick)); before = len(ops)
        at = run(lab, v, me, came)
        if not at: return
        key = (at, tuple(v[k] for k in names))
        if key in seen: return
        seen.add(key); times[at] = times.get(at, 0) + 1
        depth = 0 if parent is None else 1
        # 先走带来新内容的局面，再走去得少的菜单
        heapq.heappush(heap, (0 if len(ops) > before else 1, times[at], me, at, v))
    arrive(F["start"], dict(F["vars"]), None, None)
    while heap and len(info) < LIMIT and (ops != allops or opts != allopts):
        _, _, me, (lab, ip), v = heapq.heappop(heap)
        can = [(j, o) for j, o in enumerate(N[lab][ip][2]) if ok(o.get("if"), v)]
        if not can: bugs.append("没有能选的选项，会卡死：" + lab)
        for j, o in can:
            opts.add((lab, ip, j)); way.setdefault((lab, ip, j), me); arrive(o["to"], dict(v), me, [lab, ip, j, o["t"]], (lab, o.get("if")))
    # 第二轮：针对性查找。只按“和目标有关的变量”区分局面，路线仍然是真实走出来的
    gates, sets = {}, {}
    into = {}
    for k, n in N.items():
        for i, o in enumerate(n):
            for t, c in ([(o[1], None)] if o[0] == "goto" else [(o[2], o[1])] if o[0] == "if" else [(x["to"], x.get("if")) for x in o[2]] if o[0] == "menu" else []):
                into.setdefault(t, []).append((k, c))
            if o[0] == "set": sets.setdefault(o[1], []).append((k, o))
    def about(lab, conds):
        """和走到 lab 有关的变量：它自己的条件，改这些变量的节点的条件，一层层往回推"""
        R, todo, done = set(), [lab], set()
        for c in conds: R |= {q[0] for q in c or []}
        used = set()
        while todo or R - used:
            while todo:
                k = todo.pop()
                if k in done: continue
                done.add(k)
                for a, c in into.get(k, []):
                    R |= {q[0] for q in c or []}
                    if len(into[k]) == 1 and not c: todo.append(a)
            for v in list(R - used):
                used.add(v)
                for k, o in sets.get(v, []):
                    todo.append(k)
                    if isinstance(o[3], str): R.add(o[3])
        return tuple(k for k in names if k in R)
    def aim(lab, conds, hit):
        keys = about(lab, conds); seen2 = set(); q = collections.deque()
        base = len(info)
        def go(l, v, parent, pick, came=(None, None)):
            me = len(info); info.append((parent, pick)); at = run(l, v, me, came)
            if at:
                k = (at, tuple(v[x] for x in keys))
                if k not in seen2: seen2.add(k); q.append((me, at, v))
        go(F["start"], dict(F["vars"]), None, None)
        while q and len(info) - base < AIM and not hit():
            me, (l, ip), v = q.popleft()
            for j, o in enumerate(N[l][ip][2]):
                if ok(o.get("if"), v): opts.add((l, ip, j)); way.setdefault((l, ip, j), me); go(o["to"], dict(v), me, [l, ip, j, o["t"]], (l, o.get("if")))
    def gate(lab, n):
        """走到 lab 之前最近的 n 个条件（沿第一次走到时的来路往回推）"""
        out, k, been = [], lab, set()
        while k and k not in been and len(out) < n:
            been.add(k)
            e = via.get(k) or min(into.get(k, [(None, None)]), key=lambda e: first.get(e[0], 1e9))
            out += e[1] or []; k = e[0]
        return out[:n]
    def prepare(lab, conds):
        """到 lab 之前要凑齐什么：目标自己的条件、最近的关卡，再加上“怎样才能得到它们”"""
        todo, start = [], F["vars"]
        def add(cs, deep):
            for c in cs:
                if c in todo or (deep and ok([c], start)): continue
                if deep < 3:
                    for k, o in sorted(sets.get(c[0], []), key=lambda e: first.get(e[0], 1e9)):
                        if not isinstance(o[3], str) and (o[2] == "+=" or ok([c], {**start, c[0]: o[3]})): add(gate(k, 2), deep + 1); break
                if c not in todo and not ok([c], start): todo.append(c)
        add([c for q in conds for c in q or []] + gate(lab, 3), 0)
        return todo
    def chain(lab, conds, hit):
        """分步走：先一个个凑齐条件，再去目标。先后会影响结果（例如过关后进不了商店），所以几种顺序都试"""
        todo = prepare(lab, conds)
        for order in itertools.islice(itertools.permutations(todo), ORDERS):
            for w in watch:
                if hit(): return
                walk(order, hit, w)
    def walk(todo, hit, busy):
        keys = {c[0] for c in todo} | busy
        start = None
        for i, want in enumerate(list(todo) + [None]):
            q, been, base, got = collections.deque(), set(), len(info), None
            def go(l, v, parent, pick, came=(None, None)):
                nonlocal got
                me = len(info); info.append((parent, pick)); at = run(l, v, me, came)
                if not at: return
                if want and got is None and ok([want], v): got = (me, at, v)
                k = (at, tuple(v[x] for x in sorted(keys)))
                if k not in been: been.add(k); q.append((me, at, v))
            if start is None: go(F["start"], dict(F["vars"]), None, None)
            else:
                q.append(start)
                if want and ok([want], start[2]): got = start
            while q and got is None and len(info) - base < AIM and not hit():
                me, (l, ip), v = q.popleft()
                for j, o in enumerate(N[l][ip][2]):
                    if ok(o.get("if"), v): opts.add((l, ip, j)); way.setdefault((l, ip, j), me); go(o["to"], dict(v), me, [l, ip, j, o["t"]], (l, o.get("if")))
            if hit(): return
            if got: start = got
    whole = not heap
    if not whole:
        for k in N:
            if k not in first: aim(k, [], lambda: k in first)
            if k not in first: chain(k, [], lambda: k in first)
        for k, i in sorted(allops - ops):
            if (k, i) not in ops: aim(k, [o[1] for o in N[k][:i] if o[0] == "if"], lambda: (k, i) in ops)
            if (k, i) not in ops: chain(k, [o[1] for o in N[k][:i] if o[0] == "if"], lambda: (k, i) in ops)
        for k, i, j in sorted(allopts - opts):
            if (k, i, j) not in opts: aim(k, [N[k][i][2][j].get("if")], lambda: (k, i, j) in opts)
            if (k, i, j) not in opts: chain(k, [N[k][i][2][j].get("if")], lambda: (k, i, j) in opts)
    def path(lab):
        return trace(first[lab])
    def trace(me):
        out = []
        while info[me][0] is not None: out.append(info[me][1]); me = info[me][0]
        return out[::-1]
    def optpath(k):
        return trace(way[k]) + [[*k, N[k[0]][k[1]][2][k[2]]["t"]]]
    # 反向查：哪些节点能走到结局
    link = {k: {o[1] for o in n if o[0] == "goto"} | {o[2] for o in n if o[0] == "if"} |
            {x["to"] for o in n if o[0] == "menu" for x in o[2]} for k, n in N.items()}
    good, grow = {k for k, n in N.items() if any(o[0] == "finish" for o in n)}, True
    while grow:
        new = {k for k in N if k not in good and link[k] & good}; good |= new; grow = bool(new)
    lost = [k for k in N if k not in first]
    return {"F": F, "path": path, "optpaths": {">".join(map(str, k)): optpath(k) for k in way}, "first": first, "lost": lost, "tried": len(info), "whole": whole,
            "deadops": sorted(o for o in allops - ops if o[0] in first),
            "deadopts": sorted(o for o in allopts - opts if o[0] in first),
            "noend": [k for k in N if k not in good], "bugs": sorted(set(bugs)), "opts": len(allopts)}

def main():
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace", line_buffering=True)
    a, want, out = sys.argv[1:], None, None
    if "--path" in a: i = a.index("--path"); want = a[i + 1]; del a[i:i + 2]
    if "--json" in a: i = a.index("--json"); out = a[i + 1]; del a[i:i + 2]
    bad, dump = 0, {}
    for F in load():
        if a and F["id"] not in a: continue
        r = explore(F); N = F["nodes"]
        if want:
            if want in r["first"]:
                print("%s %s：" % (F["id"], want)); [print("  %d. [%s] %s" % (i + 1, p[0], p[3])) for i, p in enumerate(r["path"](want))]
            elif want in N: print(F["id"], want, "走不到")
            continue
        dump[F["id"]] = {k: r["path"](k) for k in r["first"]}
        L = [len(p) for p in dump[F["id"]].values()]
        dump[F["id"]].update(r["optpaths"])
        print("%s %s：节点 %d / %d 能到，选项 %d / %d 能选；最远的节点要选 %d 次；试了 %d 种局面" % (F["id"], F["title"],
              len(r["first"]), len(N), r["opts"] - len(r["deadopts"]) - sum(len(o[2]) for k in r["lost"] for o in N[k] if o[0] == "menu"), r["opts"], max(L), r["tried"]))
        miss = "（所有局面都试过，确定走不到）" if r["whole"] else "（试到上限仍没走到）"
        E = ["节点走不到%s：%s" % (miss, k) for k in r["lost"]]
        E += ["节点 %s 第 %d 步永远不会执行：%s" % (k, i + 1, N[k][i][0]) for k, i in r["deadops"]]
        E += ["节点 %s 的选项永远不能选%s：→ %s" % (k, miss, N[k][i][2][j]["to"]) for k, i, j in r["deadopts"]]
        E += ["之后走不到任何结局：" + k for k in r["noend"]] + r["bugs"]
        for e in E: print("  ✗", e)
        bad += len(E)
    if out: json.dump(dump, open(out, "w", encoding="utf-8"), ensure_ascii=False)
    if not want: print("没通过，共 %d 处" % bad if bad else "通过")
    return bad
if __name__ == "__main__": sys.exit(1 if main() else 0)
