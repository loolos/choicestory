/* Choice Story Engine：选项式剧情引擎。没有依赖，直接用 <script> 引入。
 *
 *   StoryEngine.mount(document.getElementById("app"), window.STORY, { /* 可选设置 *\/ });
 *
 * 数据由 tools/build.py 从 story/*.txt 生成；格式见 docs/data-format.md。 */
"use strict";
window.StoryEngine = (() => {
/* 界面文字。mount 时用 options.text 覆盖，就能换成别的语言。{0} {1} 是会填进去的内容。 */
const TEXT = {
  slow: "慢速", mid: "标准", fast: "快速", now: "立即", speed: "文字速度",
  auto: "自动", autoSpeed: "自动播放速度", times: "{0}×", skip: "跳过已读", log: "回看", hide: "看图", save: "存档", load: "读档", exit: "标题",
  skipTip: "快进已读过的内容", hideTip: "隐藏界面看图（H），点画面恢复",
  back: "◀ 后退", backTip: "退回上一句（←）", prev: "⏪ 上个选择", prevTip: "退回上一个选择，重新选（↑）",
  redo: "↶ 重选", redoTip: "回到之前做过的任意一个选择",
  endBack: "◀ 退回上一个选择", endPick: "↶ 尝试其他分支", endAgain: "重玩本章", endExit: "返回标题",
  close: "✕ 关闭", close2: "◀ 返回", yourName: "你的名字", ending: "结局 · {0}",
  endCount: "已发现 {0} / {1} 个结局，到过 {2} / {3} 个节点",
  resume: "↻ 继续", chapter: "▶ {0}", chapterInfo: "结局 {0}/{1} · 节点 {2}/{3}",
  toChoice: "↶ 回到之前的选择", toChoiceInfo: "{0} · 最近一次游玩的 {1} 个选择",
  toChoiceTip: "最近的在最上面。回去后，画面和进度都会恢复成当时的样子。",
  picked: "当时选了：{0}", leftFresh: "　★ {0} 个没走过", leftHalf: "　◐ {0} 个没走完", leftNone: "　✓ 都走完了",
  loadTitle: "读取存档", loadInfo: "手动存档共 {0} 格", saveTitle: "保存进度",
  saveTo: "存到 {0} 号档", loadFrom: "读取 {0} 号档", empty: "空", overwrite: "再点一次，覆盖 {0} 号档",
  saved: "已保存到 {0} 号档", saveFail: "保存失败：浏览器存储空间不足", history: "对白回看", colon: "：",
  gallery: "✦ CG 鉴赏", galleryInfo: "已解锁 {0} / {1}", galleryBack: "◀ 返回", galleryAll: "全部章节", galleryChapter: "按章节筛选",
  galleryExtra: "其他", gallerySize: "缩略图大小", locked: "未解锁", lockedTip: "在故事里看到这张图后解锁", frames: "{0} 帧",
  play: "▶ 播放", pause: "⏸ 暂停", framePrev: "‹ 上一帧", frameNext: "下一帧 ›", picPrev: "上一张（←）", picNext: "下一张（→）",
  fresh: "还没走过", half: "走过，但后面还有没到过的", done: "这条路后面全走完了",
};
const PAGE = `
<section class="se-home"><div class="se-card">
  <h1 class="se-home-title"></h1><p class="se-home-sub"></p>
  <label class="se-home-name"><span data-t="yourName"></span><input class="se-player" type="text" maxlength="12"></label>
  <div class="se-home-list"></div>
</div></section>
<section class="se-view" hidden>
  <div class="se-stage">
    <div class="se-bg"></div>
    <img class="se-sprite se-left" alt=""><img class="se-sprite se-right" alt="">
    <div class="se-cgbox"><img class="se-cg" alt=""></div>
  </div>
  <header class="se-top">
    <span class="se-chapter"></span><div class="se-hud"></div><span class="se-space"></span>
    <select class="se-speed" data-label="speed"><option value="slow" data-t="slow"></option><option value="mid" data-t="mid"></option><option value="fast" data-t="fast"></option><option value="now" data-t="now"></option></select>
    <button class="se-btn se-auto" data-t="auto"></button><select class="se-speed se-autospeed" data-label="autoSpeed" data-tip="autoSpeed" hidden></select><button class="se-btn se-skip" data-t="skip" data-tip="skipTip"></button>
    <button class="se-btn se-history" data-t="log"></button><button class="se-btn se-hide" data-t="hide" data-tip="hideTip"></button>
    <button class="se-btn se-save" data-t="save"></button><button class="se-btn se-load" data-t="load"></button><button class="se-btn se-exit" data-t="exit"></button>
  </header>
  <div class="se-note" role="status"></div>
  <div class="se-bottom">
    <div class="se-menu" hidden></div>
    <div class="se-dlg"><div class="se-name" hidden></div><div class="se-text"></div><div class="se-more">▼</div>
      <div class="se-steps"><button class="se-btn se-back" data-t="back" data-tip="backTip"></button><button class="se-btn se-prev" data-t="prev" data-tip="prevTip"></button><button class="se-btn se-redo" data-t="redo" data-tip="redoTip"></button></div></div>
  </div>
  <div class="se-end" hidden><div>
    <h2 class="se-end-title"></h2><p class="se-end-sub"></p><p class="se-end-count"></p>
    <button class="se-btn se-end-back" data-t="endBack"></button><button class="se-btn se-end-pick" data-t="endPick"></button><br>
    <button class="se-btn se-end-again" data-t="endAgain"></button><button class="se-btn se-end-exit" data-t="endExit"></button>
  </div></div>
</section>
<section class="se-gallery" hidden>
  <header class="se-gal-top"><button class="se-btn se-gal-back" data-t="galleryBack"></button><span class="se-gal-count"></span><span class="se-space"></span>
    <select class="se-speed se-gal-chapter" data-label="galleryChapter"></select>
    <input class="se-gal-size" type="range" min="110" max="340" step="10" data-label="gallerySize" data-tip="gallerySize"></header>
  <div class="se-gal-grid"></div>
  <div class="se-gal-view" hidden>
    <img class="se-gal-img" alt="">
    <button class="se-gal-nav se-gal-prev" data-tip="picPrev" data-label="picPrev">‹</button><button class="se-gal-nav se-gal-next" data-tip="picNext" data-label="picNext">›</button>
    <button class="se-btn se-gal-close" data-t="close"></button>
    <div class="se-gal-bar"><span class="se-gal-title"></span>
      <span class="se-gal-frames"><button class="se-btn se-gal-fprev" data-t="framePrev"></button><button class="se-btn se-gal-play"></button><button class="se-btn se-gal-fnext" data-t="frameNext"></button><span class="se-gal-frame"></span></span></div>
  </div>
</section>
<div class="se-panel" hidden><div class="se-card">
  <header><span class="se-panel-title"></span><button class="se-btn se-panel-close" data-t="close"></button></header>
  <div class="se-panel-body"></div>
</div></div>`;

/* options：playerName 返回玩家名字的函数；onClose 标题页上“返回”按钮的动作（嵌在别的网页里时用）；
   saves 手动存档格数（默认 6）；base 素材路径前缀；keyboard 是否用快捷键（默认 true）；text 界面文字 */
function mount(root, story, options = {}) {
  const CHAPTERS = story.chapters, BASE = options.base || "", SLOTS = options.saves || 6, AUTO = "auto";
  const words = Object.assign({}, TEXT, options.text);
  const T = (k, ...a) => words[k].replace(/\{(\d)\}/g, (_, i) => a[i]);
  root.classList.add("se"); root.innerHTML = PAGE;
  const $ = n => root.querySelector(".se-" + n);
  root.querySelectorAll("[data-t]").forEach(e => { e.textContent = T(e.dataset.t); });
  root.querySelectorAll("[data-tip]").forEach(e => { e.title = T(e.dataset.tip); });
  root.querySelectorAll("[data-label]").forEach(e => e.setAttribute("aria-label", T(e.dataset.label)));

  // 每个故事用自己的存储名，同一网站放几个故事也不会串档
  const K = {}; ["saves", "read", "ends", "nodes", "opt", "trail", "slots", "name", "cgs"].forEach(k => { K[k] = "story:" + story.id + ":" + k; });
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const clone = o => JSON.parse(JSON.stringify(o));
  const TYPE_MS = { slow: 45, mid: 26, fast: 12, now: 0 };
  const RATES = [1, 1.5, 2, 3, 4, 6, 8];      // 自动播放的倍速，打字和停顿一起加快

  let F = null;            // 当前章节
  let st = null;           // 状态：{chapter,label,ip,vars,bg,bgm,left,right,cg,pan}
  let entry = null;        // 进入当前标签时的状态；剧本更新后读旧档时用它
  let full = "", typing = false, menuOn = false, open = false, skip = false, picks = [];
  let tType = 0, tAuto = 0, tNote = 0;
  let log = [];
  /* 走过的每一步（一句话或一个菜单），用来后退。选过的菜单带 pick，会存进浏览器，通关后仍可回来改选。 */
  let steps = [];
  const read = new Set(load(K.read, []));
  /* 到过的节点，记成 "章节#节点" */
  const nodes = new Set(load(K.nodes, []));
  function reach(label) {
    const k = F.id + "#" + label;
    if (!nodes.has(k)) { nodes.add(k); store(K.nodes, [...nodes]); }
  }
  const reached = (f, label) => nodes.has(f.id + "#" + label);
  /* 选项的三种标记：fresh 没走过；half 走过，但后面还有没到过的节点；done 后面全走完了。
     “后面”= 从选项的去处往下能到的节点，绕回当前菜单、或回到到这里必经的更早节点（例如大厅）就停，
     不然处处能回大厅，每个选项都会牵连整章。 */
  const maps = new Map();
  function shape(f) {
    if (maps.has(f)) return maps.get(f);
    const next = Object.create(null), prev = Object.create(null), order = [], seen = new Set([f.start]);
    for (const l in f.nodes) {
      next[l] = [...new Set(f.nodes[l].flatMap(o => o[0] === "goto" ? [o[1]] : o[0] === "if" ? [o[2]] : o[0] === "menu" ? o[2].map(x => x.to) : []))].filter(t => f.nodes[t]);
      for (const t of next[l]) (prev[t] = prev[t] || []).push(l);
    }
    for (const stack = [[f.start, 0]]; stack.length;) {
      const top = stack[stack.length - 1], t = next[top[0]][top[1]++];
      if (t === undefined) { order.push(top[0]); stack.pop(); }
      else if (!seen.has(t)) { seen.add(t); stack.push([t, 0]); }
    }
    order.reverse();
    const at = Object.create(null), up = Object.create(null); up[f.start] = f.start;      // up[节点] = 到它之前最近的必经节点
    order.forEach((l, i) => { at[l] = i; });
    for (let again = true; again;) {
      again = false;
      for (const l of order.slice(1)) {
        let d = null;
        for (let p of prev[l]) {
          if (!up[p]) continue;
          if (d === null) { d = p; continue; }
          while (p !== d) { while (at[p] > at[d]) p = up[p]; while (at[d] > at[p]) d = up[d]; }
        }
        if (up[l] !== d) { up[l] = d; again = true; }
      }
    }
    const m = { next, up }; maps.set(f, m); return m;
  }
  function mark(f, label, to) {
    if (!reached(f, to)) return "fresh";
    const { next, up } = shape(f), stop = new Set([label]);
    for (let l = label; up[l] && up[l] !== l;) { l = up[l]; stop.add(l); }
    const seen = new Set([to]), todo = stop.has(to) ? [] : [to];
    while (todo.length) for (const t of next[todo.pop()]) {
      if (stop.has(t) || seen.has(t)) continue;
      if (!reached(f, t)) return "half";
      seen.add(t); todo.push(t);
    }
    return "done";
  }
  const progress = f => { const all = Object.keys(f.nodes); return [all.filter(l => reached(f, l)).length, all.length]; };
  const opt = Object.assign({ speed: "mid", auto: false, rate: 1, thumb: 200 }, load(K.opt, {}));
  if (!RATES.includes(opt.rate)) opt.rate = 1;
  const rate = () => opt.auto ? opt.rate : 1;

  const test = (c, vars) => (c || []).every(([v, o, n]) => {
    const x = (vars || st.vars)[v];
    return o === "==" ? x === n : o === "!=" ? x !== n : o === ">=" ? x >= n : o === "<=" ? x <= n : o === ">" ? x > n : x < n;
  });
  const fill = s => s.split("{name}").join(player());

  const player = () => options.playerName ? options.playerName() || story.player || "" : $("player").value.trim() || story.player || "";
  const isPlayer = name => !!story.player && name === story.player;

  /* ---------- 声音 ---------- */
  const music = new Audio(); music.loop = true; music.volume = 0.5;
  const url = p => BASE + p;
  const playBGM = p => { music.src = url(p); music.play().catch(() => {}); };
  const stopBGM = () => { music.pause(); music.removeAttribute("src"); };
  const playSE = p => { const a = new Audio(url(p)); a.volume = 0.7; a.play().catch(() => {}); };

  /* ---------- 画面 ---------- */
  // 素材名 -> 文件路径，由 build.py 查好写进数据。草稿模式下缺的素材查不到，就不显示
  const file = (kind, name) => story.files[kind + "/" + name];
  function setImg(el, p) { if (p) el.src = url(p); else el.removeAttribute("src"); }
  function setSprite(side, id) {
    st[side] = id;
    const el = $(side);
    el.classList.toggle("on", !!(id && file("sprite", id)));
    if (id) setImg(el, file("sprite", id));
  }
  function speaker(side) {   // 说话的一方变亮
    ["left", "right"].forEach(s => $(s).classList.toggle("dim", !!side && s !== side));
  }
  function setBg(b) {
    st.bg = b;
    $("bg").style.backgroundImage = file("bg", b) ? `url("${url(file("bg", b))}")` : "none";
  }
  /* 逐帧动画：播完停在最后一帧（loop 则循环）。存档和后退只记最后一帧。 */
  let tAnim = 0;
  let showing = null;       // 画面上这张图（或这段动画）在图库里的名字
  function setAnim(frames, ms, loop) {
    setCg(frames[frames.length - 1]); showing = picId(frames);
    if (skip) return;
    const pre = frames.map(f => { const i = new Image(); setImg(i, file("cg", f)); return i; });
    let i = 0;
    (function tick() {
      if (pre[i].src) $("cg").src = pre[i].src;
      i++;
      if (i >= pre.length) { if (!loop) return; i = 0; }
      tAnim = setTimeout(tick, ms);
    })();
  }
  function setCg(c, pan) {
    clearTimeout(tAnim);
    st.cg = c; st.pan = !!pan; showing = c;
    const im = $("cg"), box = $("cgbox");
    box.classList.toggle("on", !!c); box.classList.toggle("pan", !!(c && pan));
    $("view").classList.toggle("has-cg", !!c);
    if (c) setImg(im, file("cg", c));
  }
  let nowBgm = null;        // 正在放的音乐；后退时相同就不从头放
  function setBgm(b) { st.bgm = nowBgm = b; if (b && file("audio", b)) playBGM(file("audio", b)); else stopBGM(); }
  function hud() {
    $("hud").innerHTML = "";
    F.bars.forEach(([v, name]) => {
      const max = F.clamp[v] ? F.clamp[v][1] : 0, d = document.createElement("span");
      d.className = "se-stat se-stat-" + v;
      d.textContent = name + " " + st.vars[v];
      if (max) { const b = document.createElement("i"); b.style.width = Math.round(st.vars[v] / max * 100) + "%"; d.append(b); }
      $("hud").append(d);
    });
  }
  function note(t) {
    const n = $("note"); n.textContent = t; n.classList.add("on");
    clearTimeout(tNote); tNote = setTimeout(() => n.classList.remove("on"), 2600);
    log.push(["", "◆ " + t]);
  }

  /* ---------- 执行 ---------- */
  function jump(label) { st.label = label; st.ip = 0; entry = clone(st); reach(label); }
  function run() {
    stopTimers(); menuOn = false; $("menu").hidden = true;
    for (let guard = 0; guard < 5000; guard++) {
      const op = F.nodes[st.label][st.ip];
      if (!op) return;
      const [c, a, b, d] = op;
      if (c === "say") return say(a, b, d);
      if (c === "menu") return menu(a, b);
      if (c === "finish") return finish(a);
      if (c === "goto") { jump(a); continue; }
      if (c === "if") { if (test(a)) { jump(b); continue; } }
      else if (c === "set") {
        const x = typeof d === "string" ? st.vars[d] : d;
        let v = b === "=" ? x : b === "+=" ? st.vars[a] + x : st.vars[a] - x;
        if (F.clamp[a]) v = Math.max(F.clamp[a][0], Math.min(F.clamp[a][1], v));
        st.vars[a] = v; hud();
      }
      else if (c === "note") note(a);
      else if (c === "bg") setBg(a);
      else if (c === "show") setSprite(a, b);
      else if (c === "cg") setCg(a, b);
      else if (c === "anim") setAnim(a, b, d);
      else if (c === "se") { if (!skip && file("audio", a)) playSE(file("audio", a)); }
      else if (c === "bgm") { const m = a === "off" ? null : a; if (st.bgm !== m) setBgm(m); }
      st.ip++;
    }
  }
  const key = () => F.id + ":" + st.label + ":" + st.ip;
  function say(name, text, ex) {
    if (ex) setSprite(ex[0], ex[1]);
    speaker(ex ? ex[0] : (story.speakers[name] || {}).side || null);
    const who = isPlayer(name) ? player() : name;
    $("name").textContent = who; $("name").hidden = !who;
    full = fill(text);
    step(who);
    log.push([who, full]); if (log.length > 2000) log.splice(0, 500);
    const seen = read.has(key());
    if (!seen) { read.add(key()); store(K.read, [...read]); }
    if (skip && !seen) setSkip(false);
    $("more").classList.remove("on");
    autosave();
    if (skip) { $("text").textContent = full; typing = false; tType = setTimeout(next, 45); return; }
    const ms = TYPE_MS[opt.speed];
    if (!ms) { typing = true; return done(); }
    // 按实际经过的时间算该显示几个字：高倍速时每个字不到 4 毫秒，浏览器的定时器跟不上，要一次出几个字
    let i = 1, last = performance.now(); typing = true;
    (function tick() {
      const now = performance.now(); i += (now - last) * rate() / ms; last = now;
      $("text").textContent = full.slice(0, Math.floor(i));
      if (i < full.length) tType = setTimeout(tick, ms / rate()); else done();
    })();
  }
  function done() {
    clearTimeout(tType); typing = false;
    $("text").textContent = full; $("more").classList.add("on");
    if (opt.auto) waitNext(900 + full.length * 70);   // 句子越长停得越久
  }
  let waitLeft = 0, waitFrom = 0, waitRate = 1;      // 还要停多久（按 1 倍速算）、从什么时候开始、当时的倍速
  function waitNext(ms) {
    clearTimeout(tAuto); waitLeft = ms; waitFrom = performance.now(); waitRate = rate();
    tAuto = setTimeout(next, ms / waitRate);
  }
  function next() {
    if (menuOn || !open || !$("end").hidden) return;
    st.ip++; run();
  }
  function click() {
    if (!$("panel").hidden || menuOn) return;
    if ($("view").classList.contains("bare")) return $("view").classList.remove("bare");
    if (skip) return setSkip(false);
    typing ? done() : (clearTimeout(tAuto), next());
  }
  function menu(prompt, opts) {
    menuOn = true; setSkip(false);
    $("more").classList.remove("on");
    if (prompt) { speaker(null); $("name").hidden = true; $("text").textContent = fill(prompt); }
    step($("name").hidden ? "" : $("name").textContent);
    const box = $("menu"); box.innerHTML = ""; picks = [];
    opts.forEach(o => {
      const ok = test(o.if);
      if (!ok && !o.lock) return;
      const b = document.createElement("button");
      b.className = "se-opt" + (ok ? "" : " locked");
      b.disabled = !ok;
      if (ok) { picks.push(b); b.append(picks.length + ". " + fill(o.t)); }
      else { b.append("🔒 " + fill(o.t)); const s = document.createElement("small"); s.textContent = o.lock; b.append(s); }
      const m = mark(F, st.label, o.to);
      b.dataset.to = o.to; b.classList.add(m); if (m !== "fresh") b.classList.add("been");
      b.title = T(m);
      b.onclick = e => {
        e.stopPropagation();
        read.add(F.id + ">" + st.label + ">" + o.to); store(K.read, [...read]);
        log.push(["", "▶ " + fill(o.t)]);
        steps[steps.length - 1].pick = fill(o.t); saveTrail();
        jump(o.to); run();
      };
      box.append(b);
    });
    box.hidden = false; box.scrollTop = 0; edges(); autosave();
  }
  /* 选项放不下时菜单可以上下滚动：标出哪一边还有没露出来的选项 */
  function edges() {
    const b = $("menu"), rest = b.scrollHeight - b.clientHeight;
    b.classList.toggle("scroll", rest > 1);
    b.classList.toggle("up", rest > 1 && b.scrollTop > 1);
    b.classList.toggle("down", rest > 1 && b.scrollTop < rest - 1);
  }
  function finish(id) {
    const e = F.ends[id], got = load(K.ends, {});
    (got[F.id] = got[F.id] || {})[id] = clone(st.vars);
    store(K.ends, got);
    const saves = load(K.saves, {}); delete saves[AUTO]; store(K.saves, saves);
    setSkip(false); unlock();
    $("end-title").textContent = T("ending", e[0]);
    $("end-sub").textContent = e[1];
    $("end-count").textContent = T("endCount", Object.keys(got[F.id]).length, Object.keys(F.ends).length, ...progress(F));
    $("end").hidden = false;
  }

  /* ---------- 后退 ---------- */
  function step(who) {
    unlock();
    steps.push({ st: clone(st), entry: clone(entry), who, text: menuOn ? $("text").textContent : full, log: log.length });
    if (steps.length > 600) steps.splice(0, 200);
    syncBack();
  }
  const chosen = () => steps.filter(s => s.pick);
  function saveTrail() {
    const t = load(K.trail, {}); t[F.id] = { ver: F.ver, steps: chosen().slice(-150) }; store(K.trail, t);
  }
  function readTrail(t, f) {   // 剧本改过时退回各段开头，已删除的段落丢掉
    if (!t) return [];
    return t.steps.filter(s => f.nodes[s.st.label]).map(s => t.ver === f.ver ? s : Object.assign({}, s, { st: s.entry }));
  }
  function syncBack() {
    $("back").disabled = steps.length < 2;
    $("redo").disabled = $("prev").disabled = !steps.some(s => s.pick);
  }
  /* 回到 list[i]，它之后的步骤作废 */
  function goStep(f, list, i) {
    const s = list[i], keep = list.slice(0, i), oldLog = open && F === f ? log.slice(0, s.log) : [];
    enter(f, clone(s.st), s.entry, keep, oldLog, s);
  }
  function back() { if (steps.length > 1) goStep(F, steps, steps.length - 2); }
  function backToChoice() {
    for (let i = steps.length - 1; i >= 0; i--) if (steps[i].pick) return goStep(F, steps, i);
  }
  function untried(f, s, kind) {     // 这个选择里，能选的选项有几个是 kind 这种标记
    const op = f.nodes[s.st.label][s.st.ip];
    if (!op || op[0] !== "menu") return 0;
    return op[2].filter(o => test(o.if, s.st.vars) && mark(f, s.st.label, o.to) === kind).length;
  }
  function choices(f, list) {
    panel(T("toChoice"), b => {
      const p = document.createElement("p"); p.className = "se-tip";
      p.textContent = T("toChoiceTip"); b.append(p);
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i]; if (!s.pick) continue;
        const n = untried(f, s, "fresh"), h = untried(f, s, "half");
        row(b, s.text.slice(0, 40) || "……", T("picked", s.pick) + (n ? T("leftFresh", n) : "") + (h ? T("leftHalf", h) : "") + (n || h ? "" : T("leftNone")), () => goStep(f, list, i))
          .classList.toggle("fresh", n + h > 0);
      }
    });
  }

  /* ---------- 存档 ---------- */
  function snapshot() {
    return { ver: F.ver, at: Date.now(), text: menuOn ? $("text").textContent : full, st: clone(st), entry: clone(entry) };
  }
  function put(slot) {
    const s = load(K.saves, {}); s[slot] = snapshot();
    if (slot !== AUTO) { const t = load(K.slots, {}); t[slot] = { ver: F.ver, steps: chosen().slice(-150) }; store(K.slots, t); }
    return store(K.saves, s);
  }
  function autosave() { put(AUTO); }
  function restore(s, slot) {
    const f = CHAPTERS.find(x => x.id === s.st.chapter);
    if (!f) return false;
    let t = clone(s.st);
    if (s.ver !== f.ver) t = clone(s.entry);              // 剧本改过：退回本段开头
    if (!f.nodes[t.label]) { t.label = f.start; t.ip = 0; }
    t.vars = Object.assign({}, f.vars, t.vars);
    enter(f, t, s.ver === f.ver ? s.entry : null, readTrail(slot ? load(K.slots, {})[slot] : load(K.trail, {})[f.id], f));
    if (slot) saveTrail();
    if (menuOn && !$("text").textContent) $("text").textContent = s.text;   // 选项没有提示语时，补回上一句
    return true;
  }
  function enter(f, state, ent, keep, oldLog, from) {
    stopTimers(); $("text").textContent = ""; $("name").hidden = true;
    F = f; st = state; entry = ent ? clone(ent) : clone(state); log = oldLog || []; steps = keep || [];
    $("home").hidden = true; $("view").hidden = false; open = true;
    $("note").classList.remove("on"); $("end").hidden = true; closePanel(); $("view").classList.remove("bare");
    $("chapter").textContent = f.title;
    setBg(st.bg); setCg(st.cg, st.pan); setSprite("left", st.left); setSprite("right", st.right);
    if (!from || st.bgm !== nowBgm) setBgm(st.bgm);
    hud();
    if (from) { $("text").textContent = full = from.text; $("name").textContent = from.who; $("name").hidden = !from.who; }
    run();
  }
  function start(f) {
    F = f; reach(f.start);
    enter(f, { chapter: f.id, label: f.start, ip: 0, vars: clone(f.vars), bg: "black", bgm: null, left: null, right: null, cg: null, pan: false });
  }
  function exit() {
    stopTimers(); setSkip(false); clearTimeout(tAnim); stopBGM(); nowBgm = null; open = false; closePanel(); $("end").hidden = true;
    $("view").hidden = true; home(); $("home").hidden = false;
  }
  function stopTimers() { clearTimeout(tType); clearTimeout(tAuto); typing = false; }
  function setSkip(v) { skip = v; $("skip").classList.toggle("active", v); }

  /* ---------- 面板：选章 / 存读档 / 回看 ---------- */
  function panel(title, fillBody) {
    stopTimers();
    if (open && !menuOn) { $("text").textContent = full; $("more").classList.add("on"); }
    setSkip(false);
    $("panel-title").textContent = title;
    const b = $("panel-body"); b.innerHTML = ""; fillBody(b);
    $("panel").hidden = false;
  }
  function closePanel() { $("panel").hidden = true; }
  function row(box, title, sub, fn, off) {
    const b = document.createElement("button"); b.className = "se-row"; b.disabled = !!off;
    const s = document.createElement("small"); s.textContent = sub;
    b.append(title, s); b.onclick = fn; box.append(b); return b;
  }
  const when = t => new Date(t).toLocaleString(options.locale || undefined, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const desc = s => { const f = CHAPTERS.find(x => x.id === s.st.chapter); return `${f ? f.title : "?"} · ${when(s.at)} · ${s.text.slice(0, 22)}`; };
  function home() {
    const b = $("home-list"), s = load(K.saves, {}), ends = load(K.ends, {}), trails = load(K.trail, {});
    b.innerHTML = "";
    if (options.onClose) row(b, T("close2"), "", options.onClose);
    if (s[AUTO]) row(b, T("resume"), desc(s[AUTO]), () => restore(s[AUTO]));
    CHAPTERS.forEach(f => row(b, T("chapter", f.title), (f.sub ? f.sub + " · " : "") + T("chapterInfo", Object.keys(ends[f.id] || {}).length, Object.keys(f.ends).length, ...progress(f)), () => start(f)));
    CHAPTERS.forEach(f => {
      const list = readTrail(trails[f.id], f);
      if (list.length) row(b, T("toChoice"), T("toChoiceInfo", f.title, list.length), () => choices(f, list));
    });
    row(b, T("loadTitle"), T("loadInfo", SLOTS), () => slots(false));
    if (PICS.length) row(b, T("gallery"), T("galleryInfo", PICS.filter(isOpen).length, PICS.length), openGallery);
  }

  /* ---------- CG 鉴赏 ----------
   * 列表由 build.py 从剧本里收集（story.gallery）。玩家真的看到过（停下来读文字或选项时还在画面上）才解锁。 */
  const PICS = story.gallery || [], picIds = new Set(PICS.map(p => p.id)), seenPics = new Set(load(K.cgs, []));
  const picId = frames => frames[0] + "~" + frames[frames.length - 1];
  const isOpen = p => p.open || seenPics.has(p.id);
  function unlock() {
    if (showing && picIds.has(showing) && !seenPics.has(showing)) { seenPics.add(showing); store(K.cgs, [...seenPics]); }
  }
  let shown = [], at = 0, frame = 0, playing = false, tGal = 0;      // shown：筛选后已解锁的图
  function openGallery() {
    const sel = $("gal-chapter"), used = CHAPTERS.filter(f => PICS.some(p => p.chapters.includes(f.id)));
    sel.innerHTML = ""; sel.append(new Option(T("galleryAll"), ""));
    used.forEach(f => sel.append(new Option(f.title, f.id)));
    if (PICS.some(p => !p.chapters.length)) sel.append(new Option(T("galleryExtra"), "*"));
    sel.hidden = sel.options.length < 3;
    $("gal-size").value = opt.thumb;
    $("home").hidden = true; $("gallery").hidden = false; grid();
  }
  function grid() {
    const want = $("gal-chapter").value, box = $("gal-grid");
    const list = PICS.filter(p => !want || (want === "*" ? !p.chapters.length : p.chapters.includes(want)));
    shown = list.filter(isOpen);
    $("gal-count").textContent = T("galleryInfo", shown.length, list.length);
    box.style.setProperty("--thumb", opt.thumb + "px"); box.innerHTML = "";
    list.forEach(p => {
      const b = document.createElement("button"), ok = isOpen(p); b.className = "se-gal-item" + (ok ? "" : " locked"); b.disabled = !ok;
      b.dataset.id = p.id;
      if (ok) {
        const im = document.createElement("img"); im.loading = "lazy"; im.alt = ""; setImg(im, file("cg", p.frames[p.frames.length - 1])); b.append(im);
        if (p.frames.length > 1) { const n = document.createElement("i"); n.textContent = "▶ " + T("frames", p.frames.length); b.append(n); }
      } else { const q = document.createElement("span"); q.textContent = "?"; b.append(q); b.title = T("lockedTip"); }
      const t = document.createElement("small"); t.textContent = ok ? p.title : T("locked"); b.append(t);
      b.onclick = () => view(shown.indexOf(p));
      box.append(b);
    });
  }
  function view(i) {
    at = (i + shown.length) % shown.length; frame = 0;
    const p = shown[at], many = p.frames.length > 1;
    $("gal-view").hidden = false; $("gal-view").classList.remove("bare");
    $("gal-title").textContent = p.title + "　" + (at + 1) + " / " + shown.length;
    $("gal-frames").hidden = !many; $("gal-prev").hidden = $("gal-next").hidden = shown.length < 2;
    play(many); if (!many) paint();
  }
  function paint() {
    const p = shown[at]; setImg($("gal-img"), file("cg", p.frames[frame]));
    $("gal-frame").textContent = (frame + 1) + " / " + p.frames.length;
  }
  function play(on) {          // 图库里的动画一律循环，方便细看
    clearTimeout(tGal); playing = on; $("gal-play").textContent = T(on ? "pause" : "play");
    if (!on) return;
    (function tick() { paint(); tGal = setTimeout(() => { frame = (frame + 1) % shown[at].frames.length; tick(); }, shown[at].ms || 90); })();
  }
  function stepFrame(d) { const n = shown[at].frames.length; if (n < 2) return; play(false); frame = (frame + d + n) % n; paint(); }
  function closeView() { clearTimeout(tGal); playing = false; $("gal-view").hidden = true; }
  function closeGallery() { closeView(); $("gallery").hidden = true; home(); $("home").hidden = false; }
  function slots(saving) {
    panel(T(saving ? "saveTitle" : "loadTitle"), b => {
      const s = load(K.saves, {});
      for (let i = 1; i <= SLOTS; i++) {
        const v = s[i];
        row(b, T(saving ? "saveTo" : "loadFrom", i), v ? desc(v) : T("empty"), e => {
          if (!saving) return restore(v, i);
          const el = e.currentTarget;
          if (v && !el.dataset.sure) { el.dataset.sure = 1; el.firstChild.data = T("overwrite", i); return; }
          const ok = put(i); closePanel(); note(ok ? T("saved", i) : T("saveFail"));
        }, !saving && !v);
      }
    });
  }
  function history() {
    panel(T("history"), b => {
      log.forEach(([w, t]) => {
        const p = document.createElement("p"); p.className = "se-log";
        if (w) { const n = document.createElement("b"); n.textContent = w + T("colon"); p.append(n); }
        p.append(t); b.append(p);
      });
      setTimeout(() => { b.scrollTop = b.scrollHeight; }, 0);
    });
  }

  /* ---------- 接线 ---------- */
  function syncOpt() {
    $("auto").classList.toggle("active", opt.auto);
    $("autospeed").hidden = !opt.auto; $("autospeed").value = opt.rate;
    $("speed").value = opt.speed; store(K.opt, opt);
  }
  $("home-title").textContent = story.title || ""; $("home-sub").textContent = story.sub || "";
  $("home-name").hidden = !story.askName;
  $("player").value = load(K.name, ""); $("player").placeholder = story.player || "";
  $("player").oninput = () => store(K.name, $("player").value.trim());
  $("stage").onclick = click; $("dlg").onclick = click;
  // 选项太多时上下拖动。手机和滚轮用浏览器自带的滚动，这里只补上鼠标按住拖；拖过之后松手不算点选项
  let drag = null, dragged = false;
  $("menu").addEventListener("scroll", edges);
  $("menu").addEventListener("pointerdown", e => {
    dragged = false;
    const b = $("menu"), x = e.clientX - b.getBoundingClientRect().left;
    if (e.pointerType === "mouse" && e.button === 0 && b.classList.contains("scroll") && x < b.clientWidth) drag = { y: e.clientY, top: b.scrollTop };
  });
  document.addEventListener("pointermove", e => {
    if (!drag) return;
    if (!(e.buttons & 1)) return drop();
    const d = e.clientY - drag.y;
    if (!dragged && Math.abs(d) < 6) return;
    dragged = true; $("menu").classList.add("drag"); $("menu").scrollTop = drag.top - d;
  });
  const drop = () => { if (!drag) return; drag = null; $("menu").classList.remove("drag"); setTimeout(() => { dragged = false; }, 0); };
  document.addEventListener("pointerup", drop); document.addEventListener("pointercancel", drop);
  $("menu").addEventListener("click", e => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  if (window.ResizeObserver) {      // 顶栏在手机上会折成几行，菜单最高只到顶栏下面
    const ro = new ResizeObserver(() => { $("view").style.setProperty("--top", $("top").offsetHeight + "px"); edges(); });
    ro.observe($("top")); ro.observe($("menu")); ro.observe($("dlg"));
  }
  $("auto").onclick = () => { opt.auto = !opt.auto; syncOpt(); clearTimeout(tAuto); if (opt.auto && !typing && !menuOn) waitNext(700); };
  RATES.forEach(n => $("autospeed").append(new Option(T("times", n), n)));
  $("autospeed").onchange = e => {      // 马上生效：正在停顿的这一句，剩下的时间按新倍速走完
    opt.rate = +e.target.value; syncOpt();
    if (!typing && !menuOn && !skip) waitNext(Math.max(0, waitLeft - (performance.now() - waitFrom) * waitRate));
  };
  $("skip").onclick = () => { if (menuOn) return; setSkip(!skip); if (skip) { stopTimers(); next(); } };
  $("speed").onchange = e => { opt.speed = e.target.value; syncOpt(); };
  $("hide").onclick = () => $("view").classList.add("bare");
  $("history").onclick = history;
  $("save").onclick = () => slots(true);
  $("load").onclick = () => slots(false);
  $("exit").onclick = exit;
  $("back").onclick = e => { e.stopPropagation(); back(); };
  $("prev").onclick = e => { e.stopPropagation(); backToChoice(); };
  $("redo").onclick = e => { e.stopPropagation(); choices(F, steps); };
  $("end-back").onclick = backToChoice;
  $("end-pick").onclick = () => choices(F, steps);
  $("panel-close").onclick = closePanel;
  $("panel").onclick = e => { if (e.target === $("panel")) closePanel(); };
  $("end-again").onclick = () => start(F);
  $("end-exit").onclick = exit;
  $("gal-back").onclick = closeGallery; $("gal-chapter").onchange = grid;
  $("gal-size").oninput = () => { opt.thumb = +$("gal-size").value; store(K.opt, opt); $("gal-grid").style.setProperty("--thumb", opt.thumb + "px"); };
  $("gal-close").onclick = closeView; $("gal-prev").onclick = () => view(at - 1); $("gal-next").onclick = () => view(at + 1);
  $("gal-play").onclick = () => play(!playing); $("gal-fprev").onclick = () => stepFrame(-1); $("gal-fnext").onclick = () => stepFrame(1);
  let touchX = null, swiped = false;      // 手机上左右滑动换图；点图片隐藏 / 显示按钮
  $("gal-view").ontouchstart = e => { touchX = e.touches.length === 1 ? e.touches[0].clientX : null; swiped = false; };
  $("gal-view").ontouchend = e => {
    const d = touchX === null ? 0 : e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(d) > 50 && shown.length > 1) { swiped = true; view(at + (d < 0 ? 1 : -1)); }
  };
  $("gal-img").onclick = () => { if (!swiped) $("gal-view").classList.toggle("bare"); swiped = false; };
  if (options.keyboard !== false) document.addEventListener("keydown", e => {
    if (!$("panel").hidden) { if (e.key === "Escape") closePanel(); return; }
    if (!$("gal-view").hidden) {
      const act = { Escape: closeView, ArrowLeft: () => view(at - 1), ArrowRight: () => view(at + 1), " ": () => { if (shown[at].frames.length > 1) play(!playing); }, ",": () => stepFrame(-1), ".": () => stepFrame(1) }[e.key];
      if (act) { e.preventDefault(); act(); }
      return;
    }
    if (!$("gallery").hidden) { if (e.key === "Escape") closeGallery(); return; }
    if (!open || /^(INPUT|SELECT)$/.test(e.target.tagName)) return;
    if (menuOn && /^[1-9]$/.test(e.key) && picks[e.key - 1]) { e.preventDefault(); picks[e.key - 1].click(); }
    else if ((e.key === " " || e.key === "Enter") && !menuOn && $("end").hidden) { e.preventDefault(); if (!e.repeat) click(); }
    else if (e.key === "ArrowLeft" || e.key === "Backspace") { e.preventDefault(); $("end").hidden ? back() : backToChoice(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); backToChoice(); }
    else if (e.key === "h" || e.key === "H") $("view").classList.toggle("bare");
    else if (e.key === "l" || e.key === "L") history();
  });
  syncOpt(); home();
  /* 可以从外面调用的接口 */
  return {
    story, start: id => start(CHAPTERS.find(f => f.id === id)), exit, back, backToChoice,
    state: () => st && clone(st),                       // 现在的状态：章节、节点、变量、画面
    reached: (id, label) => nodes.has(id + "#" + label),
    progress: id => progress(CHAPTERS.find(f => f.id === id)),
    mark: (id, label, to) => mark(CHAPTERS.find(f => f.id === id), label, to),
    refresh: home,                                      // 重画标题页，例如玩家改了名字、导入了进度
    home: $("home").firstElementChild,                  // 标题页的卡片，可以往里加按钮
    gallery: () => PICS.map(p => ({ id: p.id, title: p.title, unlocked: isOpen(p) })),
    debug: { visit: ks => ks.forEach(k => nodes.add(k)), forget: () => nodes.clear() },   // 只给测试用
  };
}
return { mount, TEXT };
})();
