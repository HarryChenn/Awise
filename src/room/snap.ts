import { useEffect, useState } from 'react';
import { isSample } from '../engine/samples';
import { lineCount } from '../engine/habits';
import { loadStage } from './load';
import type { Look, Stage } from './stage';

/**
 * 房间的封面。示例是预先画好的图（tools/covers.mjs），别人发来的在本机现画。
 * 画图用的那台离屏舞台排着队一间间来，闲下来就拆掉，不占显存。
 */
interface Shot {
  url: string | null;
  hear: Set<(url: string) => void>;
}
/** 有人等着看，一间最多画这么久 */
const PATIENCE = 5000;
const shots = new Map<string, Shot>();
const keyOf = (l: Look) => `${l.id}/${l.paint}/${l.answers.join('')}/${lineCount(l)}`;
const ready = (l: Look) => (isSample(l.id) ? `${import.meta.env.BASE_URL}covers/${l.id}.webp` : (shots.get(keyOf(l))?.url ?? null));

let stage: Stage | null = null;
let queue: Promise<unknown> = Promise.resolve();
let idle = 0;

async function shoot(look: Look, shot: Shot) {
  try {
    const { Stage, fontReady } = await loadStage();
    await fontReady();
    clearTimeout(idle);
    const canvas = document.createElement('canvas');
    stage ??= new Stage(canvas, 40);
    stage.size(828, 612);
    // 影子磨匀了才交，这之前页面上是平面版
    const blob = await stage.still(look, PATIENCE);
    if (!blob) return;
    const url = (shot.url = URL.createObjectURL(blob));
    shot.hear.forEach((f) => f(url));
  } catch {
    // 画不了：平面版顶着。别记成画过了，下回还能再试
    shots.delete(keyOf(look));
  } finally {
    clearTimeout(idle);
    idle = window.setTimeout(() => {
      stage?.dispose();
      stage = null;
    }, 4000);
  }
}

/** 等这间房的图 */
function watch(look: Look, hear: (url: string) => void): () => void {
  const key = keyOf(look);
  let shot = shots.get(key);
  if (!shot) {
    const fresh: Shot = { url: null, hear: new Set() };
    shot = fresh;
    shots.set(key, fresh);
    queue = queue.then(() => shoot(look, fresh));
  }
  shot.hear.add(hear);
  if (shot.url) hear(shot.url);
  const { hear: all } = shot;
  return () => void all.delete(hear);
}

export function useCover(look: Look): string | null {
  const [url, setUrl] = useState(() => ready(look));
  const key = keyOf(look);
  useEffect(() => {
    setUrl(ready(look));
    if (!isSample(look.id)) return watch(look, setUrl);
    // look 每次都是新对象，内容没变就不用重画
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return url;
}
