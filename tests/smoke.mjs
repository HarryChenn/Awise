/**
 * 浏览器冒烟：先 npm run build，再 npm run smoke。要有 playwright（全局装的也行）。
 * 两个人从头走一遍：甲布置好、复制链接；乙打开链接、布置、看到两间房的比较。
 * 另外每一页都在电脑和手机宽度下看一眼，不许横向溢出、不许报错。截图写到 $SMOKE_OUT（默认 .smoke）。
 * 只跑其中几条：npm run smoke -- 断网 手机
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const OUT = process.env.SMOKE_OUT ?? '.smoke';
mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: 0 }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
// 没有显卡时每个浏览器只有一条线在画，几件事各开各的才能同时走
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browsers = [];
const errors = [];

/** 浏览器都是中文的，网站第一次打开还是英文；lang 是 zh 就当这个人以前自己选过中文。flags 换一套浏览器参数；known 是这条线自己弄出来的报错，不算 */
async function open(size, lang = 'zh', { flags = args, known = /^$/, ...more } = {}) {
  const browser = await chromium.launch({ args: flags });
  browsers.push(browser);
  const ctx = await browser.newContext({ viewport: size, locale: 'zh-CN', permissions: ['clipboard-read', 'clipboard-write'], reducedMotion: 'reduce', ...more });
  if (lang === 'zh') await ctx.addInitScript(() => localStorage.getItem('awise-lang') ?? localStorage.setItem('awise-lang', 'zh'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !known.test(m.text()) && errors.push(`${m.text()} ${m.location().url}`));
  return page;
}

/** 从名字填到最后一步。picks 是十二题各选第几个，lines 是另外标成底线的事 */
async function furnish(page, name, picks, lines = []) {
  await page.getByLabel('名字').fill(name);
  await page.getByRole('radio', { name: '第 3 种墙漆' }).check();
  await page.getByRole('button', { name: '下一题' }).click();
  for (const [i, k] of picks.entries()) {
    await page.getByText(`第 ${i + 1} 题，共 12 题`).waitFor();
    const next = page.getByRole('button', { name: '下一题' });
    assert.equal(await next.isDisabled(), true, `第 ${i + 1} 题没答就能往下走`);
    if (i === 2) {
      // 用键盘：方向键只换答案，不会自己翻页，按回车才走
      await page.locator('.choices input').nth(k).focus();
      await page.keyboard.press('Space');
      await page.waitForTimeout(1100);
      await page.getByText('第 3 题，共 12 题').waitFor();
      await page.keyboard.press('Enter');
    } else await page.locator('.choices label').nth(k).click(); // 点了就自己翻到下一题
  }
  await page.getByRole('heading', { name: '哪几件最要紧？' }).waitFor();
  // 「不和抽烟的人住」本身就是底线，不用再标
  assert.equal(await page.locator('.picks li', { hasText: '抽烟' }).locator('.tag').count(), picks[8] === 3 ? 1 : 0);
  for (const what of lines) await page.getByRole('group', { name: what }).getByRole('button', { name: '底线' }).click();
  await page.getByRole('button', { name: '继续' }).click();
  await page.getByLabel('房租最多').fill('1000');
  await page.getByLabel('联系方式').fill(`wx-${name}`);
  await page.getByRole('button', { name: '好了' }).click();
}

const t0 = Date.now();
const say = (what) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s`.padStart(5), what);

const flow = async () => {
  const a = await open({ width: 1280, height: 800 });
  await a.goto(base);
  await a.getByRole('link', { name: '布置我的房间' }).click();
  await furnish(a, '阿甲', [1, 1, 1, 1, 1, 1, 1, 1, 3, 1, 1, 1], ['打扫']);
  await a.getByRole('heading', { name: '阿甲的房间' }).waitFor();
  await a.waitForSelector('.live[data-ready=true]');
  await a.getByRole('button', { name: '复制我的链接' }).click();
  await a.getByText('复制好了').waitFor();
  say('甲布置好了，链接复制到了');
  const link = await a.evaluate(() => navigator.clipboard.readText());
  assert.match(link, /#r=2/);
  await a.getByRole('link', { name: '改「打扫」: 一周几次' }).getByText('底线').waitFor();

  await Promise.all([change(a), visit(link)]);
};

/** 甲回来改答案 */
const change = async (a) => {
  // 点左箭头是不改了；名字清空了走开，也不会丢掉整间房
  await a.getByRole('link', { name: /改「做饭」: 一周几次/ }).click();
  await a.getByText('基本点外卖').click();
  await a.getByRole('button', { name: '不改了' }).click();
  await a.getByRole('link', { name: /改「做饭」: 一周几次/ }).waitFor();
  await a.getByRole('link', { name: '改名字、墙漆' }).click();
  await a.getByLabel('名字').fill('');
  await a.goBack();
  await a.getByRole('heading', { name: '阿甲的房间' }).waitFor();
  assert.equal(await a.getByText('房间改过了').count(), 0);

  // 刷新以后还在；从单子上改一题，改完回到房间，提醒链接旧了
  await a.reload();
  await a.getByRole('link', { name: /改「做饭」/ }).click();
  await a.getByText('几乎每天').click();
  await a.getByRole('button', { name: '好了' }).click();
  await a.getByRole('link', { name: /改「做饭」: 几乎每天/ }).waitFor();
  await a.getByText('房间改过了').waitFor();

  await a.close();
  say('甲改了一题');
};

/** 乙在手机上打开甲的链接 */
const visit = async (link) => {
  const b = await open({ width: 390, height: 844 });
  await b.goto(link);
  await b.getByRole('heading', { name: '阿甲的房间' }).waitFor();
  assert.equal(await b.getByText('不抽，也不和抽烟的人住').isVisible(), false, '没布置就先看到了对方的答案');
  await b.screenshot({ path: `${OUT}/visit.png` });
  // 房间里的东西点一下，才写出是怎么答的
  const room = await b.locator('.visit .room').boundingBox();
  await b.mouse.click(room.x + room.width * 0.386, room.y + room.height * 0.48);
  await b.locator('.tags').getByText('不抽，也不和抽烟的人住').waitFor();
  await b.screenshot({ path: `${OUT}/visit-tag.png` });
  await b.getByRole('button', { name: '布置我的房间' }).click();
  await furnish(b, '小乙', [4, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1]);
  await b.getByRole('heading', { name: '碰到底线了' }).waitFor();
  assert.ok((await b.locator('.talk').innerText()).includes('抽烟'));
  await b.getByText('wx-阿甲').waitFor();
  assert.equal(await b.evaluate(() => scrollY), 0, '换了一页没有从头看');
  await b.waitForSelector('.floor img >> nth=1', { timeout: 40000 });
  await b.screenshot({ path: `${OUT}/compare.png` });
  say('乙看到了比较');

  // 挑两条约定，整张复制下来；刷新还在
  await b.getByRole('button', { name: '只下楼抽' }).click();
  await b.getByRole('button', { name: '晚回来的人轻手轻脚' }).click();
  await b.getByText('谈好 2 件').waitFor();
  await b.getByRole('button', { name: '复制约定' }).click();
  await b.getByText('复制好了').waitFor();
  const rules = await b.evaluate(() => navigator.clipboard.readText());
  assert.ok(rules.startsWith('小乙和阿甲的室友约定\n') && rules.includes('抽烟：只下楼抽') && rules.includes('每人每月 $1,000 以内') && /\n点开就能看到约定，也能直接同意：http\S+#r=2\S+$/.test(rules), rules);
  await b.reload();
  await b.getByText('谈好 2 件').waitFor();

  await b.getByRole('button', { name: '移走这间房' }).click();
  await b.getByText('示例房间').waitFor();
  assert.equal(await b.getByText('阿甲').count(), 0);

  // 想找两个以上室友：挑好的几组点进去看
  await b.getByRole('heading', { name: '几个人一起住' }).waitFor();
  await b.getByRole('button', { name: '4', exact: true }).click();
  await b.locator('.strip[data-n="4"]').first().click();
  // 上一页的标题里也有「每两个人」这几个字，要一字不差才算翻过去了
  await b.getByRole('heading', { name: '每两个人', exact: true }).waitFor();
  assert.equal(await b.locator('.duos li').count(), 6);

  await b.goto(`${base}#r=123`);
  await b.getByText('没认出来').waitFor();
};

const look = async (size, tag, lang) => {
  const page = await open(size, lang);
  await page.addInitScript(() => {
    localStorage.setItem('awise-me', JSON.stringify({
      id: 'aaaaa', name: 'WWWWWWWWWWWW', paint: 1, answers: [2, 2, 1, 1, 1, 2, 0, 1, 3, 3, 1, 1], weights: [2, 1, 1, 0, 1, 1, 1, 1, 2, 1, 0, 1],
      budget: 999999, currency: 0, movein: 2770, mates: 4, room: 2, gender: 2, sameGender: true, year: 5, area: 'W'.repeat(40), contact: 'w'.repeat(40),
    }));
    // 名字最长、件件不一样、还寄来一堆约定的人
    localStorage.setItem('awise-people', JSON.stringify([`2bobob11aaa1aa11aa0000000...${btoa(`${'M'.repeat(12)}\n\n`).replace(/=/g, '')}`]));
    localStorage.setItem('awise-offers', JSON.stringify({ bobob: { to: 'aaaaa', deal: { sleep: [0, 1, 2], guests: [0], clean: [1, 2] } } }));
    localStorage.setItem('awise-deals', JSON.stringify({ bobob: { sleep: [0], music: [0, 1] } }));
  });
  for (const at of ['', 'set/0', 'set/9', 'set/13', 'set/14', 'edit/1', 'room', 'people', 'with/smp02', 'with/bobob', 'house/smp02+smp05+smp07+smp04', 'with/nope']) {
    await page.goto(`${base}#/${at}`);
    await page.waitForTimeout(700);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(over <= 0, `${tag} ${at || '首页'} 横向溢出 ${over}px`);
    if (/^(set|edit)/.test(at)) {
      const under = await page.evaluate(() => document.querySelector('.move .go').getBoundingClientRect().bottom - innerHeight);
      assert.ok(under <= 0, `${tag} ${at} 的按钮在屏幕下面 ${under}px，要滚才看得到`);
      const cut = await page.evaluate(() => {
        const box = (e) => e.getBoundingClientRect();
        const clipped = [...document.querySelectorAll('.picks p, .picks p *, .choices span')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline');
        const covered = [...document.querySelectorAll('.picks li')].filter((li) => {
          const [text, side] = [li.querySelector('p'), li.querySelector('.seg, .tag')].map(box);
          return text.right > side.left + 1 && text.bottom > side.top + 1;
        });
        // 下拉框：每一项选上了都要写得下
        const pen = document.createElement('canvas').getContext('2d');
        const long = [...document.querySelectorAll('.pair select')].flatMap((s) => {
          const css = getComputedStyle(s);
          pen.font = css.font;
          const room = s.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
          return [...s.options].filter((o) => pen.measureText(o.text).width > room);
        });
        return [...clipped, ...covered, ...long].map((e) => e.textContent);
      });
      assert.deepEqual(cut, [], `${tag} ${at} 有字看不全`);
    }
    if (/^(with\/smp|house)/.test(at)) {
      // 房间下面那行字：和标题对齐，也没被分数压住。宽屏上才看得出歪没歪
      if (tag === 'desk') await page.setViewportSize({ width: 1600, height: 900 });
      const tap = await page.evaluate(() => {
        const [line, title, dot] = ['.tap', '.verdict h1', '.score'].map((s) => document.querySelector(s));
        const words = document.createRange();
        words.selectNodeContents(line);
        const s = dot.getBoundingClientRect();
        const under = [...words.getClientRects()].some((r) => r.right > s.left && r.left < s.right && r.bottom > s.top && r.top < s.bottom);
        return { off: Math.round(line.getBoundingClientRect().left - title.getBoundingClientRect().left), under };
      });
      if (tag === 'desk') await page.setViewportSize(size);
      assert.deepEqual(tap, { off: 0, under: false }, `${tag} ${at} 房间下面那行字的位置`);
    }
    if (at === 'with/bobob') {
      await page.getByRole('button', { name: 'MMMMMMMMMMMM picked 5 rules' }).waitFor();
      await page.locator('.s-rules').screenshot({ path: `${OUT}/${tag}-rules.png` });
    }
    if (at === 'with/smp02') assert.equal(await page.title(), 'You and Leo · Awise');
    await page.screenshot({ path: `${OUT}/${tag}-${at.replace(/\W/g, '-') || 'home'}.png` });
  }
  await page.close();
};

/** 答完的一个人 */
const person = (id, name, answers) => ({ id, name, paint: 1, answers, weights: Array(12).fill(1), budget: null, currency: 0, movein: null, mates: null, room: 0, gender: 0, sameGender: false, year: 0, area: '', contact: '' });
/** 开一个新浏览器当一台设备，不画 3D，快。who 是这台设备上已经布置好的人 */
const device = async (who, size) => {
  const page = await open(size, 'zh', { flags: ['--disable-3d-apis', '--disable-gpu'] });
  if (who) await page.addInitScript((me) => localStorage.getItem('awise-me') || localStorage.setItem('awise-me', me), JSON.stringify(who));
  await page.goto(base);
  return page;
};
const copied = async (page, button) => {
  await page.getByRole('button', { name: button }).click();
  await page.getByText('复制好了').waitFor();
  return page.evaluate(() => navigator.clipboard.readText());
};
const paste = async (page, text) => {
  await page.goto(`${base}#/people`);
  await page.getByLabel('粘贴房间链接').fill(text);
  await page.keyboard.press('Enter');
};

/** 换设备：旧的上面复制搬家链接，新的上面打开，房间、收下的人、约定都在，地址里不留东西 */
const moving = async () => {
  const [jia, yi] = [person('jiaaa', '阿甲', [0, 0, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1]), person('yiiii', '小乙', [4, 4, 3, 1, 3, 3, 1, 1, 1, 1, 1, 1])];
  const [old, other, fresh] = await Promise.all([device(jia, { width: 1280, height: 800 }), device(yi, { width: 390, height: 844 }), device(null, { width: 390, height: 844 })]);
  await other.goto(`${base}#/room`);
  await paste(old, await copied(other, '复制我的链接'));
  await old.getByRole('button', { name: '来人之前先说一声' }).click();
  await old.getByText('谈好 1 件').waitFor();
  await old.goto(`${base}#/room`);
  await old.getByText('你收下的那间房也在里面').waitFor();
  const link = await copied(old, '复制搬家链接');
  await old.locator('.moving').screenshot({ path: `${OUT}/moving-old.png` });

  await fresh.goto(link);
  await fresh.getByRole('heading', { name: '把阿甲的房间搬到这台设备？' }).waitFor();
  assert.equal(await fresh.evaluate(() => localStorage.getItem('awise-people')), null, '还没点就搬了');
  await fresh.screenshot({ path: `${OUT}/moving-new.png` });
  await fresh.getByRole('button', { name: '搬过来' }).click();
  await fresh.getByRole('heading', { name: '阿甲的房间' }).waitFor();
  assert.match(fresh.url(), /#\/room$/);
  await fresh.reload();
  await fresh.goto(`${base}#/with/yiiii`);
  await fresh.getByText('谈好 1 件').waitFor();

  // 已经有别的房间的设备：说清楚会换掉谁；说不搬就什么都不动
  await paste(other, link);
  await other.getByText('这台设备上现在是小乙的房间').waitFor();
  await other.screenshot({ path: `${OUT}/moving-warn.png` });
  await other.getByRole('button', { name: '先不搬' }).click();
  await other.getByRole('heading', { name: '小乙的房间' }).waitFor();
  await Promise.all([old, other, fresh].map((p) => p.close()));
};

/** 两个人来回一趟：甲挑好约定发过去，乙点开就看得到，改一条、同意剩下的发回来，甲看到哪条还没同意 */
const pact = async () => {
  const [jia, yi] = [person('jiaaa', '阿甲', [0, 0, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1]), person('yiiii', '小乙', [4, 4, 3, 1, 3, 3, 1, 1, 1, 1, 1, 1])];
  const [a, b] = await Promise.all([device(jia, { width: 1280, height: 800 }), device(yi, { width: 390, height: 844 })]);

  // 乙先把自己的房间发给甲
  await b.goto(`${base}#/room`);
  await paste(a, await copied(b, '复制我的链接'));
  await a.getByText('先谈这几件').waitFor();
  assert.equal(await a.getByText('小乙选了').count(), 0);
  for (const what of ['23 点以后关大灯、戴耳机', '厨房、卫生间一周一轮', '来人之前先说一声']) await a.getByRole('button', { name: what }).click();
  await a.getByText('谈好 3 件').waitFor();
  const first = await copied(a, '复制约定');

  // 整段话贴进去就行
  await paste(b, first);
  await b.getByRole('button', { name: '阿甲挑了 3 条约定' }).waitFor();
  await b.screenshot({ path: `${OUT}/pact-1.png` });
  await b.getByRole('button', { name: '阿甲挑了 3 条约定' }).click();
  await b.waitForTimeout(300);
  const at = await b.locator('.s-rules h2').boundingBox();
  assert.ok(at.y > 0 && at.y < 844, `点了没有跳到约定那里，还差 ${at.y}px`);
  await b.screenshot({ path: `${OUT}/pact-2.png` });
  await b.getByRole('button', { name: '同意: 厨房、卫生间一周一轮' }).click();
  await b.getByText('两人都同意 1 件').waitFor();
  await b.getByRole('button', { name: '全都同意' }).click();
  await b.getByText('你和阿甲选的一样').waitFor();
  // 自己再添一条，发回去
  await b.locator('.deals').getByRole('button', { name: '晚回来的人轻手轻脚' }).click();
  await b.getByText('等阿甲同意').waitFor();
  await b.screenshot({ path: `${OUT}/pact-3.png` });
  const reply = await copied(b, '复制约定');

  await paste(a, reply);
  await a.getByRole('button', { name: '小乙挑了一条约定' }).waitFor();
  await a.getByText('两人都同意 3 件').waitFor();
  await a.screenshot({ path: `${OUT}/pact-4.png` });
  await a.getByRole('button', { name: '同意: 晚回来的人轻手轻脚' }).click();
  await a.getByText('你和小乙选的一样').waitFor();
  assert.equal(await a.getByText('小乙挑了').count(), 0);

  // 转给第三个人：房间打得开，约定不是写给他的，不出现
  const c = await device(person('bingg', '小丙', yi.answers), { width: 390, height: 844 });
  await paste(c, first);
  await c.getByText('先谈这几件').waitFor();
  assert.equal(await c.getByText('阿甲挑了').count(), 0);
  await Promise.all([a, b, c].map((p) => p.close()));
};

/** 列表翻到一半点进去，从头看；退回来还在原处。系统收走画布，自己会重画 */
const back = async () => {
  const page = await open({ width: 390, height: 844 });
  await page.goto(`${base}#/people`);
  await page.locator('.crates img').last().waitFor();
  const from = await page.evaluate(() => {
    scrollTo(0, 300);
    const y = scrollY;
    document.querySelectorAll('.crates a')[5].click();
    return y;
  });
  assert.ok(from > 100);
  await page.locator('.visit').waitFor();
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.goBack();
  await page.locator('.crates').waitFor();
  assert.equal(await page.evaluate(() => scrollY), from, '退回来没回到原处');

  await page.goto(`${base}#/set/0`);
  await page.waitForSelector('.live[data-ready=true]');
  await page.evaluate(() => {
    window.old = document.querySelector('.live canvas');
    window.old.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  await page.waitForFunction(() => document.querySelector('.live[data-ready=true] canvas') && document.querySelector('.live canvas') !== window.old);
  await page.close();
};

/** 从首页点「布置我的房间」：第一眼就是画好的样子，等 3D 接上来也看不出换过。点得快、点得慢都一样 */
const enter = async (stay) => {
  const page = await open({ width: 390, height: 844 });
  await page.goto(base);
  await page.waitForTimeout(stay);
  await page.getByRole('link', { name: '布置我的房间' }).click();
  await page.locator('.live').waitFor();
  await page.waitForFunction(() => document.querySelector('.live[data-ready=true]') || [...document.querySelectorAll('.live img')].some((i) => i.complete && i.naturalWidth));
  const soon = (await page.locator('.live[data-ready=true]').count()) > 0;
  const box = await page.locator('.live').boundingBox();
  const first = await page.screenshot({ clip: box });
  await page.waitForSelector('.live[data-ready=true]');
  await page.waitForTimeout(700); // 淡过去要 0.4 秒
  const last = await page.screenshot({ clip: box, path: `${OUT}/enter-${stay}.png` });
  // 每个点差多少，取平均。量过：平面版和 3D 差 20，照片和 3D 差 3，没有显卡的机器影子磨得粗，差 5 上下
  const far = await page.evaluate(
    async (shots) => {
      const [a, b] = await Promise.all(
        shots.map(async (s) => {
          const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
          const c = new OffscreenCanvas(img.width, img.height).getContext('2d');
          c.drawImage(img, 0, 0);
          return c.getImageData(0, 0, img.width, img.height).data;
        }),
      );
      return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / (a.length * 0.75);
    },
    [first, last].map((s) => s.toString('base64')),
  );
  say(`停 ${stay} 毫秒点进去，${soon ? '3D 已经备好' : '先看照片'}，第一眼和最后差 ${far.toFixed(1)}`);
  assert.ok(far < 10, '点进去先看到的不是画好的房间');

  // 画布还是那一块：换一页不重画
  await page.evaluate(() => (window.mine = document.querySelector('.live canvas')));
  await page.goto(`${base}#/`);
  await page.getByRole('link', { name: '布置我的房间' }).click();
  await page.waitForSelector('.live[data-ready=true]', { timeout: 1000 });
  assert.ok(await page.evaluate(() => document.querySelector('.live canvas') === window.mine));
  await page.close();
};

/** 头一次打开以后就断网：首页、布置、示例都要还在 */
const offline = async () => {
  const page = await open({ width: 390, height: 844 });
  await page.goto(base);
  // 3D 部分、四张空房间的照片、八张封面都存好了再断。封面首页自己也用，可能比空房间先存好，要分开数
  await page.evaluate(async () => {
    for (;;) {
      const box = await caches.open('awise-1');
      const urls = (await box.keys()).map((r) => r.url);
      const count = (s) => urls.filter((u) => u.includes(s)).length;
      if (count('/assets/stage-') && count('/empty/') === 4 && count('/covers/') === 8) return;
      await new Promise((r) => setTimeout(r, 200));
    }
  });
  await page.context().setOffline(true);
  await page.reload();
  await page.getByRole('link', { name: '布置我的房间' }).click();
  await page.waitForSelector('.live[data-ready=true]');
  await page.goto(`${base}#/people`);
  await page.waitForFunction(() => document.images.length === 8 && [...document.images].every((i) => i.complete && i.naturalWidth));
  await page.close();
};

/** 已经布置好的一间房，直接放进本机存的东西里 */
const settled = (page) =>
  page.addInitScript(() => {
    localStorage.setItem('awise-me', localStorage.getItem('awise-me') ?? JSON.stringify({ id: 'aaaab', name: '阿平', paint: 5, answers: [3, 1, 2, 2, 1, 3, 0, 1, 1, 0, 1, 0], weights: Array(12).fill(1) }));
  });

/** 浏览器画不了 3D：房间是平面的，答一题照样变；3D 那份文件不白下 */
const flat = async () => {
  const page = await open({ width: 390, height: 844 }, 'zh', { flags: ['--disable-3d-apis', '--disable-gpu'] });
  await settled(page);
  let asked = 0;
  page.on('request', (r) => /\/stage-.*\.js/.test(r.url()) && asked++);
  await page.goto(`${base}#/edit/1`);
  assert.equal(await page.evaluate(() => document.createElement('canvas').getContext('webgl2')), null, '这个浏览器还画得了 3D，白测了');
  const room = page.locator('.live .flat');
  const before = await room.innerHTML();
  await page.locator('.choices label').nth(0).click();
  assert.notEqual(await room.innerHTML(), before, '换了答案，平面的房间没跟着变');
  await page.screenshot({ path: `${OUT}/flat-edit.png` });
  await page.goto(`${base}#/with/smp02`);
  await page.locator('.floor .flat').waitFor();
  await page.locator('.floor img').waitFor();
  assert.ok((await page.locator('.peek .flat').count()) > 0, '放大图是空的');
  await page.waitForTimeout(2500); // 预存文件是打开两秒以后的事
  await page.screenshot({ path: `${OUT}/flat-with.png`, fullPage: true });
  assert.equal(asked, 0);
  await page.close();
};

/** 3D 那份文件头两次没下下来：先看平面的，自己会再试 */
const again = async () => {
  const page = await open({ width: 390, height: 844 }, 'zh', { known: /Failed to load resource/, serviceWorkers: 'block' });
  await settled(page);
  let asked = 0;
  await page.route(/\/stage-.*\.js/, (r) => (++asked <= 2 ? r.abort() : r.continue()));
  await page.goto(`${base}#/room`);
  await page.locator('.live[data-ready=false] .flat').waitFor();
  await page.waitForSelector('.live[data-ready=true]');
  assert.ok(asked > 2);
  await page.goto(`${base}#/with/smp02`);
  await page.waitForFunction(() => document.querySelectorAll('.floor img').length === 2);
  await page.close();
};

/** 影子不许先硬后软：房间亮出来以后、换了一题以后，没动过的那块墙一直是一个颜色 */
const shadow = async () => {
  const page = await open({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('awise-me', JSON.stringify({ id: 'aaaab', name: '阿平', paint: 1, answers: [1, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 0], weights: Array(12).fill(1) }));
    // 画布画完就清空，读不到颜色；这里让它留着
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, more) {
      return get.call(this, kind, kind === 'webgl2' ? { ...more, preserveDrawingBuffer: true } : more);
    };
  });
  await page.goto(`${base}#/edit/6`);
  await page.waitForSelector('.live[data-ready=true]');
  const jump = await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    // 窗帘和吊灯之间、架子上面的那块后墙
    const wall = () => {
      const g = document.querySelector('.live canvas');
      c.drawImage(g, g.width * 0.38, g.height * 0.1, g.width * 0.1, g.height * 0.15, 0, 0, 1, 1);
      return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const watch = async (ms) => {
      const seen = [];
      for (const t0 = performance.now(); performance.now() - t0 < ms || seen.length < 8; ) {
        await new Promise(requestAnimationFrame);
        seen.push(wall());
      }
      if (!seen.every((s) => s.every(Boolean))) throw new Error(`没读到墙的颜色：${seen[0]}`);
      return Math.max(...[0, 1, 2].map((k) => Math.max(...seen.map((s) => s[k])) - Math.min(...seen.map((s) => s[k]))));
    };
    const lit = await watch(1500);
    const picked = watch(3500);
    document.querySelectorAll('.choices label')[3].click();
    return [lit, await picked];
  });
  say(`墙的颜色差：亮出来以后 ${jump[0]}，换了一题 ${jump[1]}`);
  assert.ok(Math.max(...jump) <= 8, '墙上的影子闪了');
  await page.close();
};

try {
  const lines = {
    流程: flow,
    断网: offline,
    来回: back,
    平面: flat,
    约定: pact,
    搬家: moving,
    重下: again,
    影子: shadow,
    进门: () => Promise.all([enter(100), enter(9000)]),
    电脑: () => look({ width: 1280, height: 800 }, 'desk', 'en'),
    手机: () => look({ width: 360, height: 640 }, 'phone', 'en'),
  };
  const only = process.argv.slice(2);
  let bad = 0;
  const todo = Object.entries(lines).filter(([name]) => !only.length || only.includes(name));
  // 同时最多三条：没有显卡时画面是处理器画的，全挤在一起谁都等到超时
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let next; (next = todo.shift()); ) {
        const [name, run] = next;
        await run().then(
          () => say(`${name}：通过`),
          (e) => {
            bad++;
            say(`${name}：没过\n${e.stack}`);
          },
        );
      }
    }),
  );
  assert.equal(bad, 0);
  assert.deepEqual(errors, []);
  console.log('冒烟通过，截图在', OUT);
} finally {
  await Promise.all(browsers.map((b) => b.close()));
  await server.close();
}
