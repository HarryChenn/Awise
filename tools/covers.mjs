/**
 * 画八间示例房间的封面 → public/covers/*.webp，和还没动过的空房间 → public/empty/*.webp（刚点进去布置时先看到的那张，四种摆设各一张）。
 * 改了 src/room 或 src/engine/samples.ts 要重跑：
 *   npm run covers            全部重画
 *   npm run covers smp03 -0   只画这几间。-0 到 -3 是空房间
 * 要有 playwright（全局装的也行）。没有显卡也能画，慢一点。
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const only = process.argv.slice(2);
const ids = [...Array.from({ length: 8 }, (_, i) => `smp0${i + 1}`), '-0', '-1', '-2', '-3'].filter((id) => !only.length || only.includes(id));
mkdirSync('public/covers', { recursive: true });
mkdirSync('public/empty', { recursive: true });

// 画的时候不管源文件改没改，不然改一个字页面就刷新，画了一半的全没了
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = `${server.resolvedUrls.local[0]}tools/covers.html`;
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    const browser = await chromium.launch({ args });
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(e.message));
    await page.goto(url);
    await page.waitForFunction(() => window.ready);
    for (let id; (id = ids.shift()); ) {
      const [data, kind] = await page.evaluate(
        async (id) => [await window.snap(window.samples('zh').find((p) => p.id === id) ?? { ...window.blank(), id }, 1104, 816, 56), window.kindOf(id)],
        id,
      );
      writeFileSync(id[0] === '-' ? `public/empty/${kind}.webp` : `public/covers/${id}.webp`, Buffer.from(data.split(',')[1], 'base64'));
      console.log(id);
    }
    await browser.close();
  }),
);
await server.close();
