/* 离线下载和更新。可选：不引入这个文件，故事照样能玩。
 *
 *   StoryOffline.attach(game);      // game 是 StoryEngine.mount 的返回值
 *
 * - 玩家点了才下载；之后自动检查更新，但只有点了才更新。
 * - 新文件先放在一边，全部下载并核对无误后才替换，中断了下次接着下。
 * - 文件清单 data/files.json 由 build.py 生成。需要 https 或 localhost，双击打开时不显示这些按钮。 */
"use strict";
window.StoryOffline = (() => {
const TEXT = {
  checking: "检查更新…", download: "⬇ 下载离线版", downloadTip: "约 {0}，下载后没有网络也能玩",
  ready: "✔ 已是最新，可离线玩", readyTip: "共 {0} 个文件，{1}", offline: "✔ 可离线玩", offlineTip: "现在连不上网络，联网后会自动检查更新",
  noNet: "连不上网络", noNetTip: "联网后点这里重试", update: "↻ 有更新，点此更新", updateTip: "{0} 个文件有变动，约 {1}。存档不受影响",
  repair: "⬇ 补齐缺少的文件", repairTip: "缺 {0} 个文件，约 {1}", pageNew: "↻ 网页有新版，点此刷新", pageNewTip: "存档不受影响",
  latest: "✔ 已是最新", working: "下载中 {0}%", workingTip: "{0} / {1} 个文件",
  broken: "下载中断，点此继续", brokenTip: "已下载的部分会保留", full: "空间不足，点此重试", fullTip: "清出一些空间后再试",
  notYet: "新版还在发布中，稍后再试", notYetTip: "服务器上的文件还没全部换好", failed: "检查失败，点此重试",
  check: "检查更新", reload: "重新加载", remove: "删除离线文件", removeSure: "再点一次删除", install: "安装到桌面", version: "版本 {0}",
};
const size = n => n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + " KB" : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + " MB";

function attach(game, options = {}) {
  if (game.story.offline === false || !("serviceWorker" in navigator) || !window.isSecureContext || !location.protocol.startsWith("http")) return null;
  const words = Object.assign({}, TEXT, options.text), T = (k, ...a) => words[k].replace(/\{(\d)\}/g, (_, i) => a[i]);
  const root = new URL("./", document.baseURI).href, LIST = "data/files.json";
  const MAIN = "story-offline:" + root, NEXT = "story-offline-next:" + root, FIRST = "story:" + game.story.id + ":autoload";
  const abs = p => root + p, fresh = (p, h) => abs(p) + "?_fresh=" + (h || Date.now());
  const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

  const box = document.createElement("div"); box.className = "se-offline";
  const main = document.createElement("button"); main.className = "se-row"; const small = document.createElement("small"); main.append("", small);
  const bar = document.createElement("div"); bar.className = "se-offline-bar";
  const mk = (t, fn) => { const b = document.createElement("button"); b.className = "se-btn"; b.textContent = t; b.onclick = fn; bar.append(b); return b; };
  let act = null, busy = false, last = 0, askInstall = null;
  const set = (k, a = [], tip = k + "Tip", b = [], fn = null) => {
    main.firstChild.data = T(k, ...a); small.textContent = words[tip] ? T(tip, ...b) : ""; act = fn; main.disabled = !fn; box.dataset.state = k;
  };
  main.onclick = () => act && act();
  const bCheck = mk(T("check"), () => check());
  mk(T("reload"), () => location.reload());
  const bInstall = mk(T("install"), async () => { askInstall.prompt(); await askInstall.userChoice; askInstall = null; bInstall.hidden = true; }); bInstall.hidden = true;
  const bRemove = mk(T("remove"), async () => {
    if (!bRemove.dataset.sure) { bRemove.dataset.sure = 1; bRemove.textContent = T("removeSure"); setTimeout(unsure, 4000); return; }
    unsure(); await caches.delete(MAIN); await caches.delete(NEXT); check();
  }); bRemove.hidden = true;
  const unsure = () => { delete bRemove.dataset.sure; bRemove.textContent = T("remove"); };
  const ver = document.createElement("span"); bar.append(ver);
  box.append(main, bar); game.home.append(box);
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); askInstall = e; bInstall.hidden = false; });

  const meta = document.querySelector('meta[name="story-version"]');
  let pageVer = meta ? meta.content : null;                 // 现在打开的网页是哪一版
  const local = async () => { const r = await caches.has(MAIN) && await (await caches.open(MAIN)).match(abs(LIST)); return r ? r.json() : null; };
  async function remote() { const r = await fetch(fresh(LIST), { cache: "no-store", signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); return r.json(); }
  const sum = (list, ps) => size(ps.reduce((n, p) => n + list.files[p][1], 0));

  /* 只比对和提示，不改动任何东西 */
  async function check() {
    if (busy) return; busy = true; last = Date.now(); bCheck.disabled = true; set("checking");
    try {
      const have = await local(); bRemove.hidden = !have;
      if (have) pageVer = have.version;                     // 下载过的，网页就是从离线文件里打开的
      let now;
      try { now = await remote(); }
      catch (e) { ver.textContent = pageVer ? T("version", pageVer) : ""; return have ? set("offline") : set("noNet", [], "noNetTip", [], check); }
      pageVer = pageVer || now.version; ver.textContent = T("version", pageVer);
      const all = Object.keys(now.files);
      if (!have) {
        if (pageVer !== now.version) return set("pageNew", [], "pageNewTip", [], () => location.reload());
        const go = () => install(now, all);
        set("download", [], "downloadTip", [sum(now, all)], go);
        // 从桌面图标第一次打开时直接下载（iPhone 的桌面图标和浏览器不共用文件）
        let auto = false; try { auto = standalone && !localStorage.getItem(FIRST); if (auto) localStorage.setItem(FIRST, "1"); } catch (e) {}
        if (auto) { busy = false; go(); }
        return;
      }
      const cache = await caches.open(MAIN), kept = new Set((await cache.keys()).map(r => r.url));
      const lack = all.filter(p => !kept.has(abs(p))), diff = all.filter(p => !have.files[p] || have.files[p][0] !== now.files[p][0]);
      const need = [...new Set([...lack, ...diff])];
      if (have.version === now.version && !need.length) return set("ready", [], "readyTip", [all.length, sum(now, all)]);
      const k = have.version === now.version ? "repair" : "update";
      set(k, [], k + "Tip", [need.length, sum(now, need)], () => install(now, need));
    } catch (e) { set("failed", [], "", [], check); }
    finally { busy = false; bCheck.disabled = false; }
  }

  async function right(res, hash) {      // 核对下载的内容和清单里的指纹
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", await res.clone().arrayBuffer()));
    return [...d.slice(0, 8)].map(x => x.toString(16).padStart(2, "0")).join("") === hash;
  }
  async function install(list, need) {
    if (busy) return; busy = true; bCheck.disabled = true;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const again = () => install(list, need), progress = n => set("working", [Math.floor(n / need.length * 100)], "workingTip", [n, need.length]);
    try {
      const next = await caches.open(NEXT), key = p => abs(p) + "?h=" + list.files[p][0];
      let n = 0, bad = 0, full = false, old = false; progress(0);
      const q = need.slice().reverse();
      await Promise.all(Array.from({ length: 6 }, async () => {
        while (q.length && bad < 4 && !full && !old) {
          const p = q.pop();
          try {
            if (!await next.match(key(p))) {
              const r = await fetch(fresh(p, list.files[p][0]), { cache: "no-store" });
              if (!r.ok) throw new Error(r.status);
              if (!await right(r, list.files[p][0])) { old = true; break; }
              await next.put(key(p), r);
            }
            progress(++n);
          } catch (e) { if (e.name === "QuotaExceededError") full = true; else bad++; }
        }
      }));
      if (full) return set("full", [], "fullTip", [], again);
      if (old) return set("notYet", [], "notYetTip", [], () => check());
      if (n < need.length) return set("broken", [], "brokenTip", [], again);
      // 全部齐了才替换；清单最后写，中途断电下次会接着换
      const cache = await caches.open(MAIN), want = new Set([LIST, ...Object.keys(list.files)].map(abs));
      for (const p of need) await cache.put(abs(p), await next.match(key(p)));
      await cache.put(abs(LIST), new Response(JSON.stringify(list), { headers: { "Content-Type": "application/json" } }));
      for (const r of await cache.keys()) if (!want.has(r.url)) await cache.delete(r);
      await caches.delete(NEXT);
      if (list.version !== pageVer && game.home.offsetParent) return location.reload();      // 在标题页就直接换成新版
      busy = false; await check();
    } catch (e) { set(e.name === "QuotaExceededError" ? "full" : "broken", [], e.name === "QuotaExceededError" ? "fullTip" : "brokenTip", [], again); }
    finally { busy = false; bCheck.disabled = false; }
  }

  // 切回网页、恢复联网时再检查，至少间隔一分钟
  const later = () => { if (!document.hidden && Date.now() - last > 60000) check(); };
  document.addEventListener("visibilitychange", later); window.addEventListener("online", () => { last = 0; later(); });
  navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(check).catch(() => { box.hidden = true; });
  return { check, state: () => box.dataset.state };
}
return { attach, TEXT };
})();
