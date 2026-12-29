import { samples } from './engine/samples';
import { can3D, loadStage } from './room/load';

/** 和 public/sw.js 里的 NAME 一致 */
const NAME = 'awise-1';

/**
 * 装到手机桌面以后，没网也打得开。
 * 头一次打开时，页面的文件是在 sw 接管之前下载的，它没见过，这里补存一遍；3D 部分、空房间的照片和示例封面也顺手备好。
 */
export async function keepOffline() {
  await navigator.serviceWorker.register('./sw.js');
  await navigator.serviceWorker.ready;
  if (can3D()) await loadStage();
  const box = await caches.open(NAME);
  // 重试下来的地址多个尾巴，存的时候去掉，下回才对得上
  const used = performance.getEntriesByType('resource').map((r) => r.name.split('?')[0]);
  const urls = [location.pathname, ...used, ...[0, 1, 2, 3].map((k) => `empty/${k}.webp`), ...samples('en').map((p) => `covers/${p.id}.webp`)]
    .map((u) => new URL(u, location.href))
    .filter((u) => u.href.startsWith(location.origin) && !u.pathname.endsWith('/sw.js'));
  for (const { href } of urls) if (!(await box.match(href, { ignoreVary: true }))) await box.add(href);
  // 发布过新版：旧版的脚本和样式不再有人用
  const now = new Set(urls.map((u) => u.href));
  for (const old of await box.keys()) if (/\/assets\/.*\.(js|css)(\?|$)/.test(old.url) && !now.has(old.url)) await box.delete(old);
}
