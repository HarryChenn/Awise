/**
 * 发链接时聊天软件里显示的那张图 → public/share.jpg。就是首页去掉按钮。
 *   npm run share
 */
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: 'zh-CN' });
await page.addInitScript(() => localStorage.setItem('awise-lang', 'zh'));
await page.goto(server.resolvedUrls.local[0]);
await page.addStyleTag({ content: '.nav, .start, .more { display: none !important } .title { font-size: 4rem !important } .lead { font-size: 1.4rem !important; margin-top: .6rem }' });
await page.waitForFunction(() => [...document.images].length > 7 && [...document.images].every((i) => i.complete && i.naturalWidth));
await page.evaluate(() => document.fonts.ready);
// 图是淡入的，等它们都显出来
await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
await page.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 86 });
await browser.close();
await server.close();
