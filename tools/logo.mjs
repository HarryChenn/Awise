/**
 * 从 src/ui/logo.ts 生成所有图标文件：
 *   public/icon.svg                 浏览器标签页，深色标签栏上自动换成白框
 *   public/icon-{192,512,mask}.png  手机桌面
 *   docs/logo{,-dark}.svg           标志加字标，给 README 和别处用
 *   npm run logo
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { BLUE, BLUE_ON_DARK, INK, MARK, DOOR, ROOM, LETTERS, S, STROKE, WORD_W } = await server.ssrLoadModule('/src/ui/logo.ts');
await server.close();

const mark = (ink, blue) => `<g fill-rule="evenodd"><path fill="${blue}" d="${DOOR}"/><path fill="${ink}" d="${ROOM}"/></g>`;
const word = (ink) => `<path fill="${ink}" d="${LETTERS.join('')}"/><path fill="none" stroke="${ink}" stroke-width="${STROKE}" d="${S}"/>`;
const svg = (box, body, attr = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${attr}>${body}</svg>`;

// 标签页图标是方的，上下各垫一点
writeFileSync(
  'public/icon.svg',
  svg('0 -2 40 40', `<style>.b{fill:${BLUE}}.k{fill:${INK}}@media(prefers-color-scheme:dark){.b{fill:${BLUE_ON_DARK}}.k{fill:#fff}}</style><g fill-rule="evenodd"><path class="b" d="${DOOR}"/><path class="k" d="${ROOM}"/></g>`) + '\n',
);

// 字高是标志的六成，上下居中
const K = 0.205;
const wide = Math.ceil(MARK.w + 10 + WORD_W * K);
const lockup = (ink, blue) =>
  svg(`0 0 ${wide} ${MARK.h}`, `${mark(ink, blue)}<g transform="translate(${MARK.w + 10} ${(MARK.h - 100 * K) / 2}) scale(${K})">${word(ink)}</g>`, ` width="${wide * 4}" height="${MARK.h * 4}" role="img" aria-label="Awise"`);
writeFileSync('docs/logo.svg', lockup(INK, BLUE) + '\n');
writeFileSync('docs/logo-dark.svg', lockup('#fff', BLUE_ON_DARK) + '\n');

const browser = await chromium.launch();
const page = await browser.newPage();
/** 白底居中；size 是标志占多宽。屋顶尖，看着偏低，往上提一点 */
const png = async (file, px, size) => {
  await page.setViewportSize({ width: px, height: px });
  const w = px * size;
  await page.setContent(`<body style="margin:0;height:100vh;background:#fff;display:grid;place-items:center"><div style="width:${w}px;margin-top:-${w * 0.02}px">${svg(`0 0 ${MARK.w} ${MARK.h}`, mark(INK, BLUE), ' style="display:block;overflow:visible"')}</div>`);
  await page.screenshot({ path: `public/${file}` });
};
await png('icon-192.png', 192, 0.58);
await png('icon-512.png', 512, 0.58);
// 安卓会把它切成圆的，图形要留在中间八成以内
await png('icon-mask.png', 512, 0.48);
await browser.close();
