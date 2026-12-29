import { ASPECT } from './frame';
import { loadStage } from './load';
import { keep, photo } from './snap';
import type { Look, Stage } from './stage';

/**
 * 自己那间房。整个网站只有一台舞台，在页面之间搬来搬去：
 * 首页上就先画好，点「布置我的房间」进去，第一眼就是成品；从单子点进去改一题再回来，也不用重画。
 * 离开这几页半分钟还没回来就拆掉，不占显存。
 */
interface Own {
  canvas: HTMLCanvasElement;
  look: Look;
  /** 在页面上多宽 */
  css: number;
  stage: Stage | null;
  ready: boolean;
}

let own: Own | null = null;
let host: HTMLElement | null = null;
let users = 0;
let idle = 0;
let lost = 0;
const hear = new Set<() => void>();
const tell = () => hear.forEach((f) => f());

/** 影子磨匀、能给人看了没有。跟 listen 一起给 useSyncExternalStore 用 */
export const isReady = () => own?.ready ?? false;
export const listen = (f: () => void) => {
  hear.add(f);
  return () => void hear.delete(f);
};

const keyOf = (l: Look) => `${l.id}/${l.paint}/${l.answers.join()}/${l.weights.join()}`;
const fit = (o: Own) => {
  const w = Math.round(Math.min(o.css * Math.min(devicePixelRatio, 2), 1400));
  if (w > 0) o.stage?.size(w, Math.round(w / ASPECT));
};

function build(look: Look, css: number): Own {
  const canvas = document.createElement('canvas');
  const mine: Own = { canvas, look, css, stage: null, ready: false };
  // 手机切到后台，系统可能把画布收走。收走了就换一块新的重画
  canvas.addEventListener('webglcontextlost', () => {
    if (own !== mine) return;
    drop();
    const again = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', again);
      if (own || !users || ++lost > 5) return;
      own = build(mine.look, mine.css);
      host?.append(own.canvas);
    };
    document.addEventListener('visibilitychange', again);
    again();
  });
  (async () => {
    const { Stage, fontReady, pause } = await loadStage();
    await fontReady();
    if (own !== mine) return;
    // 分几步做，中间都让一让：这时候多半还在首页，别耽误人点东西
    const s = (mine.stage = new Stage(canvas));
    fit(mine);
    await pause();
    if (own !== mine) return;
    s.show(mine.look, false);
    await s.compile();
    if (own !== mine) return;
    s.start(
      () => {
        mine.ready = true;
        tell();
      },
      // 布置好的留一张照片，比较页上自己那间就不用再画
      () => mine.look.answers.every((a) => a >= 0) && keep(mine.look, canvas),
    );
  })().catch(() => {
    // 画不了 3D：页面上是平面的那张，答一题也添一样东西
  });
  return mine;
}

function drop() {
  const old = own;
  own = null;
  old?.canvas.remove();
  old?.stage?.dispose();
  tell();
}

/** 先备着，这一页还不用看见。返回「不用了」 */
export function warm(look: Look, css: number): () => void {
  users++;
  clearTimeout(idle);
  if (own && own.look.id !== look.id) drop();
  own ??= build(look, css);
  const url = photo(look);
  if (url) new Image().src = url;
  return () => {
    if (--users > 0) return;
    // 还没画完就不看了：停掉，别跟这一页要画的抢
    if (own?.ready) idle = window.setTimeout(drop, 30000);
    else drop();
  };
}

/** 摆到这一页上 */
export function seat(el: HTMLElement, look: Look): () => void {
  const leave = warm(look, el.clientWidth);
  host = el;
  el.append(own!.canvas);
  const measure = () => {
    if (!own || !el.clientWidth) return;
    own.css = el.clientWidth;
    fit(own);
  };
  measure();
  wear(look, false);
  // 画布搬了家，上面的东西不一定还在
  own!.stage?.paint();
  const watch = new ResizeObserver(measure);
  watch.observe(el);
  return () => {
    watch.disconnect();
    if (host === el) host = null;
    if (own?.canvas.parentNode === el) own.canvas.remove();
    leave();
  };
}

/** 换成这个样子 */
export function wear(look: Look, animate: boolean) {
  if (!own || keyOf(own.look) === keyOf(look)) return;
  own.look = look;
  own.stage?.show(look, animate);
}
