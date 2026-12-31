/**
 * 发布以后像普通访客一样打开线上网站看一遍，Actions 里 deploy 完了自己跑。
 *   npm run look                       看线上
 *   npm run look -- http://localhost:4173/   看别处的
 * 和冒烟的分别：冒烟查的是刚构建出来的文件，这里查的是别人真正打开的那个地址。
 * 有一样不对就退出 1；截图写到 $LOOK_OUT（没设就不写）。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? 'HarryChenn/Awise').split('/');
const site = process.argv[2] ?? `https://${owner.toLowerCase()}.github.io/${repo}/`;
const OUT = process.env.LOOK_OUT;
if (OUT) mkdirSync(OUT, { recursive: true });

/**
 * 以前发出去的链接，写死在这里，不许跟着格式改：打不开就是把别人手里的链接弄坏了。
 * 以后格式升版本，在后面加一条新的，旧的留着。里面都是编的人。
 */
const OLD = {
  第一版: ['1oldaa774477248414502114.nm.24l.56ys5LiA54mI55qE5oi_6Ze0CuWcsOmTgeermemZhOi_kQo', '第一版的房间'],
  第二版: ['2oldbbdd6aab4141163022053.uk.25b.56ys5LqM54mI55qE5oi_6Ze0CuW4guS4reW_gwo', '第二版的房间'],
};
/** 带着写给 lookm 的两条约定 */
const DEAL = `${OLD.第二版[0]}.lookm100002000000`;
/** 搬家链接第 1 版：自己的房间，加上面两间 */
const MOVE =
  '1.2~2lookm4444444474440011043.p0.24t.55yL5LiA6YGNCuemu-Wtpuagoei1sOi3r-WNgeWIhumSnwo~000000000000000000000000.2oldaa7744772484145021143.nm.24l.56ys5LiA54mI55qE5oi_6Ze0CuWcsOmTgeermemZhOi_kQo~000010000000000000000000.2oldbbdd6aab4141163022053.uk.25b.56ys5LqM54mI55qE5oi_6Ze0CuW4guS4reW_gwo';

const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const PHONE = { width: 390, height: 844 };
const DESK = { width: 1280, height: 800 };
const LONG = { timeout: 60_000 };

// 刚发布完，有的机房还在给旧的那份。等到页面上写的提交和这次的一样再看
const want = process.argv[2] ? undefined : process.env.GITHUB_SHA?.slice(0, 7);
let build;
for (let n = 0; n < 40; n++) {
  const html = await fetch(`${site}?${Date.now()}`, { cache: 'no-store' }).then((r) => r.text()).catch(() => '');
  build = /<meta name="build" content="(.*?)"/.exec(html)?.[1];
  if (want ? build === want : html) break;
  await new Promise((r) => setTimeout(r, 5000));
}
console.log(`看的是 ${site}，版本 ${build ?? '没写'}`);
let bad = 0;
if (want && build !== want) {
  bad++;
  console.log(`✗ 等了三分多钟还不是这次发布的 ${want}`);
}

/** 浏览器都是中文的，网站第一次打开还是英文；lang 是 zh 就当这个人以前自己选过中文 */
async function visit(name, path, { size = PHONE, lang = 'zh' }, run, again = false) {
  const t = Date.now();
  const wrong = new Set();
  const browser = await chromium.launch({ args });
  const ctx = await browser.newContext({ viewport: size, locale: 'zh-CN' });
  if (lang === 'zh') await ctx.addInitScript(() => localStorage.getItem('awise-lang') ?? localStorage.setItem('awise-lang', 'zh'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => wrong.add(e.message));
  page.on('console', (m) => m.type() === 'error' && wrong.add(m.text()));
  page.on('response', (r) => r.status() >= 400 && wrong.add(`${r.status()} ${r.url()}`));
  let said = '';
  try {
    await page.goto(site + path, LONG);
    said = (await run(page)) ?? '';
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) wrong.add(`横向多出 ${over}px`);
  } catch (e) {
    wrong.add(e.message.split('\n').slice(0, 3).join(' '));
  }
  if (OUT) await page.screenshot({ path: `${OUT}/${name}.png` }).catch(() => {});
  await browser.close();
  if (wrong.size && again) bad++;
  console.log(`${wrong.size ? '✗' : '✓'} ${name}${again ? '，第二次' : ''}（${((Date.now() - t) / 1000).toFixed(1)} 秒）${said}${[...wrong].map((w) => `\n    ${w}`).join('')}`);
  // 真的网络偶尔会断一下：再看一次，两次都不对才算
  if (wrong.size && !again) await visit(name, path, { size, lang }, run, true);
}

/** 房间里有画好的画面，不是一块空墙：照片，或者画完了的 3D */
const drawn = async (page, n) => {
  await page.waitForFunction(
    (n) =>
      [...document.querySelectorAll('.room')].filter(
        (r) => r.matches('.live[data-ready=true]') || [...r.querySelectorAll('img')].some((i) => i.complete && i.naturalWidth),
      ).length >= n,
    n,
    LONG,
  );
};
const heading = (page, name) => page.getByRole('heading', { name, level: 1 }).waitFor(LONG);

const looks = [
  () =>
    visit('首页和第一题', '', {}, async (page) => {
      await page.getByRole('link', { name: '布置我的房间' }).click(LONG);
      await page.getByLabel('名字').fill('看一遍');
      await page.waitForSelector('.live[data-ready=true]', LONG);
      await page.getByRole('button', { name: '下一题' }).click();
      await page.getByText('第 1 题，共 12 题').waitFor();
      assert.equal(await page.locator('.choices label').count(), 5);
    }),
  () =>
    visit('第一次打开是英文', '', { size: DESK, lang: 'en' }, async (page) => {
      await page.getByRole('link', { name: 'Furnish My Room' }).waitFor(LONG);
      // 分享到聊天软件里的那张卡片，写的是全的网址，得真的取得到
      const card = await page.locator('meta[property="og:image"]').getAttribute('content');
      const r = await page.request.get(card);
      assert.match(`${r.status()} ${r.headers()['content-type']}`, /^200 image\//, card);
    }),
  () =>
    visit('示例和点东西', '#/people', { size: DESK }, async (page) => {
      await page.waitForFunction(() => {
        const l = [...document.querySelectorAll('.crates img')];
        return l.length === 8 && l.every((i) => i.complete && i.naturalWidth);
      }, null, LONG);
      await page.locator('.crates a').nth(3).click();
      const room = page.locator('.visit .room');
      await room.locator('img').waitFor(LONG);
      const box = await room.boundingBox();
      await page.mouse.click(box.x + box.width * 0.1, box.y + box.height * 0.85);
      await page.locator('.tags p').waitFor();
      return await page.locator('.tags p').innerText();
    }),
  ...Object.entries(OLD).map(
    ([v, [code, name]]) =>
      () =>
        visit(`${v}的链接`, `#r=${code}`, {}, async (page) => {
          await heading(page, new RegExp(name));
          await drawn(page, 1);
        }),
  ),
  () =>
    visit('搬家、比较、合住', `#m=${MOVE}`, {}, async (page) => {
      await page.getByRole('button', { name: '搬过来' }).click(LONG);
      await heading(page, /看一遍的房间/);
      assert.ok(!page.url().includes('m='), '搬完了链接还留在地址里');
      await page.goto(`${site}#/with/oldbb`);
      await page.locator('.verdict h1').waitFor(LONG);
      await drawn(page, 2);
      const two = await page.locator('.verdict h1').innerText();
      // 对方寄来约定
      await page.goto(`${site}#r=${DEAL}`);
      await page.getByText('第二版的房间挑了 2 条约定，看看同不同意').waitFor(LONG);
      await page.goto(`${site}#/house/oldaa+oldbb`);
      await page.locator('.floor-many').waitFor(LONG);
      await drawn(page, 3);
      return `两个人：${two}；三个人：${await page.locator('.verdict h1').innerText()}`;
    }),
  () =>
    visit('坏掉的链接', '#r=2broken', {}, async (page) => {
      await page.getByRole('link', { name: '布置我的房间' }).waitFor(LONG);
      return await page.locator('.bad').first().innerText();
    }),
];
// 没有显卡的机器一次开两个，都开会互相拖慢
await Promise.all([0, 1].map(async () => { for (let f; (f = looks.shift()); ) await f(); }));
if (bad) {
  console.log(`${bad} 处不对`);
  process.exit(1);
}
console.log('都看过了，没有不对的地方');
