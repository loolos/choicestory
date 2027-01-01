/* 离线缓存。只有玩家点了“下载离线版”之后才有内容；没下载时一律走网络。
 * 下载、检查更新、更新都由 engine/offline.js 负责，这里只管取文件。 */
"use strict";
const scope = self.registration.scope, CACHE = "story-offline:" + scope;      // 名字带上网址，同一网站放几个故事也不冲突

self.addEventListener("install", e => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

/* iPhone 播放声音时会分段请求，要按段回应 */
async function ranged(req, res) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (!m || (!m[1] && !m[2])) return res;
  const blob = await res.blob(), size = blob.size;
  const start = m[1] ? +m[1] : Math.max(0, size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  return new Response(blob.slice(start, end + 1), { status: 206, headers: {
    "Content-Type": res.headers.get("Content-Type") || "audio/mpeg", "Content-Length": String(end - start + 1),
    "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes" } });
}

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || !url.href.startsWith(scope) || url.searchParams.has("_fresh")) return;      // _fresh：检查和下载更新时直接问服务器
  const plain = url.origin + url.pathname, key = plain === scope ? scope + "index.html" : plain;
  e.respondWith((async () => {
    const hit = await caches.has(CACHE) && await (await caches.open(CACHE)).match(key);
    return hit ? (req.headers.has("range") ? ranged(req, hit) : hit) : fetch(req);
  })());
});
