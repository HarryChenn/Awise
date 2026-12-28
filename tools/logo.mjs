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
const { BLUE, BLUE_ON_DARK, INK, MARK, DOOR, FRAME, WORD_W, LETTERS, S, KNOB } = await server.ssrLoadModule('/src/ui/logo.ts');
await server.close();

const mark = (ink, blue) =>
  `<g stroke-width="${MARK.round}" stroke-linejoin="round" fill-rule="evenodd"><path fill="${blue}" stroke="${blue}" d="${DOOR}"/><path fill="${ink}" stroke="${ink}" d="${FRAME}"/></g>`;
const word = (ink, blue) =>
  `<path fill="${ink}" d="${LETTERS.join('')}"/><path fill="none" stroke="${ink}" stroke-width="22" d="${S}"/><circle fill="${blue}" cx="${KNOB.x}" cy="${KNOB.y}" r="${KNOB.r}"/>`;
const svg = (x, y, w, h, body, attr = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}"${attr}>${body}</svg>`;

// 标签页图标是方的，左右各让半格
writeFileSync(
  'public/icon.svg',
  svg(-0.5, 0, 41, 41, `<style>.b{fill:${BLUE};stroke:${BLUE}}.k{fill:${INK};stroke:${INK}}@media(prefers-color-scheme:dark){.b{fill:${BLUE_ON_DARK};stroke:${BLUE_ON_DARK}}.k{fill:#fff;stroke:#fff}}</style><g stroke-width="${MARK.round}" stroke-linejoin="round" fill-rule="evenodd"><path class="b" d="${DOOR}"/><path class="k" d="${FRAME}"/></g>`) + '\n',
);

// 字标脚踩在房子的地面上，和房框一样高的七成
const lockup = (ink, blue) => svg(0, 0, 146, MARK.h, `${mark(ink, blue)}<g transform="translate(48 9) scale(.22)">${word(ink, blue)}</g>`, ' width="584" height="164" role="img" aria-label="Awise"');
writeFileSync('docs/logo.svg', lockup(INK, BLUE) + '\n');
writeFileSync('docs/logo-dark.svg', lockup('#fff', BLUE_ON_DARK) + '\n');

const browser = await chromium.launch();
const page = await browser.newPage();
/** 白底居中；size 是标志占多宽。门扇往下坠，看着偏左下，往右上挪一点 */
const png = async (file, px, size) => {
  await page.setViewportSize({ width: px, height: px });
  const w = px * size;
  await page.setContent(`<body style="margin:0;background:#fff"><div style="position:absolute;left:${(px - w) / 2 - w * 0.01}px;top:${(px - w * 1.025) / 2 + w * 0.01}px;width:${w}px">${svg(0, 0, MARK.w, MARK.h, mark(INK, BLUE))}</div>`);
  await page.screenshot({ path: `public/${file}` });
};
await png('icon-192.png', 192, 0.62);
await png('icon-512.png', 512, 0.62);
// 安卓会把它切成圆的，图形要留在中间八成以内
await png('icon-mask.png', 512, 0.5);
await browser.close();
