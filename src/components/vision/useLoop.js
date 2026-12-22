import {useCallback, useEffect, useRef, useState} from 'react';

/** A looping clock from 0 to 1, like a GIF you can pause. Stops off-screen and starts paused for reduced motion. */
export default function useLoop(seconds, key, ref) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const clock = useRef(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false);
  }, []);
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    clock.current = still ? 0.9 : 0;
    setT(clock.current);
  }, [key]);
  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0, last = 0, visible = true;
    const io = new IntersectionObserver(([e]) => {visible = e.isIntersecting;});
    if (ref.current) io.observe(ref.current);
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 32) return;
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      if (!visible) return;
      clock.current = (clock.current + dt / 1000 / seconds) % 1;
      setT(clock.current);
    };
    raf = requestAnimationFrame(tick);
    return () => {cancelAnimationFrame(raf); io.disconnect();};
  }, [playing, seconds, key, ref]);

  const seek = useCallback((v) => {clock.current = v; setT(v); setPlaying(false);}, []);
  return {t, playing, setPlaying, seek};
}
