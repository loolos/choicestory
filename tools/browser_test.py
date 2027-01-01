# -*- coding: utf-8 -*-
"""用真浏览器、真引擎把每个节点走一遍，并检查后退。需要 playwright 和 Chrome。

  python tools/reach.py --json paths.json
  python tools/browser_test.py paths.json [chrome 路径]

每个节点：从头开始，按 paths.json 的路线点选项，确认真的到了，并且有“到过”标记。
每个选项（全部都会点到）：点完按“上个选择”，确认退回原来的菜单，变量和画面都一样。只看结构，不看内容。"""
import io, json, os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = r"""([id, all]) => {
  const D = window.game, F = D.story.chapters.find(f => f.id === id), $ = i => document.querySelector(".se-" + i), bad = [];
  const flow = () => { for (let i = 0; i < 3000 && $("menu").hidden && $("end").hidden; i++) $("stage").click(); };
  const snap = () => { const s = JSON.parse(JSON.stringify(D.state())); return JSON.stringify(s); };
  const tried = new Set(); let backs = 0, picks = 0;
  for (const [node, path] of Object.entries(all)) {
    D.debug.forget(); D.start(id); flow();
    let lost = false;
    for (const [lab, ip, j] of path) {
      const s = D.state(), o = F.nodes[lab][ip][2][j];
      const find = () => [...document.querySelectorAll(".se-menu button")].find(b => !b.disabled && b.dataset.to === o.to && b.textContent.includes(o.t.split("{name}")[0]));
      let b = find();
      if (s.label !== lab || !b) { bad.push(node + "：走到 " + s.label + " 就和路线对不上了（应在 " + lab + "）"); lost = true; break; }
      const k = lab + ">" + ip + ">" + j;
      if (!tried.has(k)) {
        tried.add(k); const before = snap(), n = document.querySelectorAll(".se-menu button").length;
        b.click(); flow();
        ($("end").hidden ? $("prev") : $("end-back")).click();
        // 选完之后如果又经过别的菜单，上个选择就是那个菜单；这里只点了一次，所以必须回到原处
        if (snap() !== before) bad.push("后退没有还原：" + k);
        if (document.querySelectorAll(".se-menu button").length !== n) bad.push("后退后选项数量不对：" + k);
        if (!D.reached(id, o.to)) bad.push("后退后丢了“到过”标记：" + k);
        b = find(); if (!b) { bad.push("后退后找不到原来的选项：" + k); lost = true; break; }
        if (!b.classList.contains("been")) bad.push("选项没有显示“到过”：" + k);
        backs++;
      }
      b.click(); picks++; flow();
    }
    if (!lost && !node.includes(">") && !D.reached(id, node)) bad.push("没到：" + node);
  }
  return { bad, backs, picks, tried: [...tried] };
}"""
def main():
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    paths = json.load(open(sys.argv[1], encoding="utf-8")); n = 0
    with sync_playwright() as p:
        kw = {"executable_path": sys.argv[2]} if len(sys.argv) > 2 else {"channel": "chrome"}
        b = p.chromium.launch(args=["--allow-file-access-from-files", "--no-sandbox"], **kw)
        pg = b.new_page(); err = []; pg.on("pageerror", lambda e: err.append(str(e)))
        sid = json.loads(open(os.path.join(ROOT, "data", "story.js"), encoding="utf-8").read().split("window.STORY = ", 1)[1].rstrip().rstrip(";"))["id"]
        pg.add_init_script("try{localStorage.setItem('story:%s:opt','{\"speed\":\"now\",\"auto\":false}')}catch(e){}" % sid)
        pg.goto("file:///" + os.path.join(ROOT, "index.html").replace("\\", "/").lstrip("/")); pg.wait_for_timeout(500)
        for fid, all in paths.items():
            r = {"bad": [], "picks": 0}; got = set(); items = list(all.items())
            for i in range(0, len(items), 25):
                x = pg.evaluate(JS, [fid, dict(items[i:i + 25])])
                r["bad"] += x["bad"]; got |= set(x["tried"]); r["picks"] += x["picks"]
            want = {k for k in all if ">" in k}
            r["bad"] += ["选项没有点到：" + k for k in want - got]
            print("%s：走过 %d 个节点；%d / %d 个选项点过并退回检查；共点 %d 次；问题 %d 处" % (fid, len(all) - len(want), len(want & got), len(want), r["picks"], len(set(r["bad"]))))
            for e in sorted(set(r["bad"]))[:30]: print("  ✗", e)
            n += len(set(r["bad"]))
        # 所有节点都走过之后，图库应该全部解锁；没解锁的图，就是剧本写了但玩家看不到的
        pics = pg.evaluate("window.game.gallery()"); lock = [x["id"] for x in pics if not x["unlocked"]]
        print("CG 图库：%d / %d 项能解锁" % (len(pics) - len(lock), len(pics)))
        for x in lock: print("  ✗ 剧本写了但玩家看不到：%s（@cg / @anim 后面要有一句文字或选项）" % x); n += 1
        for e in sorted(set(err)): print("  ✗ 网页报错：", e); n += 1
        b.close()
    print("没通过" if n else "通过"); return n
if __name__ == "__main__": sys.exit(1 if main() else 0)
