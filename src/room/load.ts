/**
 * 3D 部分（three.js 和整间房，约 160 KB）用到了才下载，一处下好大家都用。
 * 没下下来不算完：隔一会儿再试，连上网、切回这一页就立刻试。这段时间里平面版（Flat）先顶着。
 */
type Kit = typeof import('./stage');

let able: boolean | undefined;
/** 这个浏览器画不画得了 3D。画不了就不必下载 */
export function can3D(): boolean {
  if (typeof document === 'undefined') return false;
  if (able === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2');
    able = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return able;
}

/** 第几次没成，歇几秒。都用完了就只等连上网、切回来 */
const REST = [1, 3, 8, 20, 60];

const rest = (n: number) =>
  new Promise<void>((go) => {
    const back = () => !document.hidden && done();
    const done = () => {
      clearTimeout(timer);
      removeEventListener('online', done);
      document.removeEventListener('visibilitychange', back);
      go();
    };
    const timer = n < REST.length ? setTimeout(done, REST[n] * 1000) : 0;
    addEventListener('online', done);
    document.addEventListener('visibilitychange', back);
  });

async function fetchKit(): Promise<Kit> {
  let url = '';
  for (let n = 0; ; n++) {
    try {
      return await (url ? import(/* @vite-ignore */ `${url}?again=${n}`) : import('./stage'));
    } catch (e) {
      // 有些浏览器会记住这个地址下载失败过，再要也不去下。报错里写着地址，换个尾巴就是新的
      url ||= /https?:\S+?\.js/.exec(String(e))?.[0] ?? '';
      await rest(n);
    }
  }
}

let kit: Promise<Kit> | undefined;
let arrived = false;
/** 3D 部分下好了没有 */
export const hasKit = () => arrived;
export const loadStage = (): Promise<Kit> => (can3D() ? (kit ??= fetchKit().finally(() => (arrived = true))) : Promise.reject(new Error('这个浏览器没有 WebGL')));
