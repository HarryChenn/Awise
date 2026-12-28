import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';
import { ASPECT } from '../room/frame';
import { PAINTS } from '../room/paints';
import type { Look, Stage } from '../room/stage';

/** 会动的那间房：答一题，添一样东西。3D 部分用到了才下载 */
export function LiveRoom({ look, children }: { look: Look; children?: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const last = useRef(look);
  const [ready, setReady] = useState(false);
  last.current = look;

  useEffect(() => {
    let gone = false;
    let watch: ResizeObserver | undefined;
    (async () => {
      const { Stage, fontReady } = await import('../room/stage');
      await fontReady();
      const el = canvas.current;
      if (gone || !el) return;
      const s = (stage.current = new Stage(el));
      const fit = () => {
        const w = Math.round(Math.min(el.clientWidth * Math.min(devicePixelRatio, 2), 1400));
        if (w > 0) s.size(w, Math.round(w / ASPECT));
      };
      fit();
      watch = new ResizeObserver(fit);
      watch.observe(el);
      s.show(last.current, false);
      s.start();
      setReady(true);
    })().catch(() => {
      // 没有 WebGL：留着墙漆色的底，题照样能答
    });
    return () => {
      gone = true;
      watch?.disconnect();
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);

  const key = `${look.id}/${look.paint}/${look.answers.join()}`;
  useEffect(() => {
    stage.current?.show(last.current);
  }, [key]);

  return (
    <div className="room live" data-ready={ready} style={{ '--wall': PAINTS[look.paint].wall } as CSSProperties}>
      <canvas ref={canvas} />
      {children}
    </div>
  );
}
