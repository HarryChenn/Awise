import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';
import { Flat } from '../room/Flat';
import { ASPECT } from '../room/frame';
import { loadStage } from '../room/load';
import { PAINTS } from '../room/paints';
import type { Look, Stage } from '../room/stage';

/** 会动的那间房：答一题，添一样东西。3D 没画好之前、画不了的时候，是平面的那张 */
export function LiveRoom({ look, children }: { look: Look; children?: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const last = useRef(look);
  const [ready, setReady] = useState(false);
  // 手机切到后台，系统可能把画布收走。收走了就换一块新的重画
  const [round, setRound] = useState(0);
  last.current = look;

  useEffect(() => {
    let gone = false;
    let watch: ResizeObserver | undefined;
    const el = canvas.current;
    const lost = () => {
      const again = () => {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', again);
        if (gone || round > 4) return;
        setReady(false);
        setRound((n) => n + 1);
      };
      document.addEventListener('visibilitychange', again);
      again();
    };
    el?.addEventListener('webglcontextlost', lost);
    (async () => {
      const { Stage, fontReady } = await loadStage();
      await fontReady();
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
      s.start(() => !gone && setReady(true));
    })().catch(() => {
      // 画不了 3D：留着平面的那张，答一题也添一样东西
    });
    return () => {
      gone = true;
      el?.removeEventListener('webglcontextlost', lost);
      watch?.disconnect();
      stage.current?.dispose();
      stage.current = null;
    };
  }, [round]);

  const key = `${look.id}/${look.paint}/${look.answers.join()}/${look.weights.join()}`;
  useEffect(() => {
    stage.current?.show(last.current, !matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, [key]);

  return (
    <div className="room live" data-ready={ready} style={{ '--wall': PAINTS[look.paint].wall } as CSSProperties}>
      <Flat look={look} />
      <canvas key={round} ref={canvas} />
      {children}
    </div>
  );
}
