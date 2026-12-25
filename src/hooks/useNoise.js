import { useEffect, useRef, useState } from 'react';

const EVERY = 100;
const QUIET_DB = -58; // an empty classroom
const LOUD_DB = -12; // everybody shouting

// How loud the room is, from 0 to 1, ten times a second. Nothing is recorded or sent.
export default function useNoise(onLevel) {
  const [status, setStatus] = useState('off'); // off | asking | on | denied | error
  const live = useRef(null);
  const listener = useRef(onLevel);
  useEffect(() => { listener.current = onLevel; });

  const stop = () => {
    const now = live.current;
    live.current = null;
    if (now) {
      clearInterval(now.timer);
      now.stream.getTracks().forEach((t) => t.stop());
      now.context.close().catch(() => {});
    }
    setStatus('off');
  };
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stop();
    };
  }, []);

  const start = async () => {
    if (live.current || status === 'asking') return;
    setStatus('asking');
    try {
      // The browser's own cleaning would hide exactly the noise to be measured.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (gone.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const context = new AudioContext();
      const meter = context.createAnalyser();
      meter.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(meter);
      const data = new Float32Array(meter.fftSize);
      let level = 0;
      const timer = setInterval(() => {
        meter.getFloatTimeDomainData(data);
        const db = 20 * Math.log10(Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length) || 1e-6);
        const now = Math.min(1, Math.max(0, (db - QUIET_DB) / (LOUD_DB - QUIET_DB)));
        level += (now - level) * (now > level ? 0.45 : 0.12); // up quickly, down slowly
        listener.current(level);
      }, EVERY);
      live.current = { stream, context, timer };
      setStatus('on');
    } catch (err) {
      if (!gone.current) setStatus(err.name === 'NotAllowedError' ? 'denied' : 'error');
    }
  };
  return { status, start, stop };
}
