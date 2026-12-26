import { useEffect, useRef, useState } from 'react';

const EVERY = 100;
const QUIET_DB = -58; // an empty classroom
const LOUD_DB = -12; // everybody shouting
const DEAF_DB = -100; // even an empty room is louder: the microphone is muted
const DEAF_AFTER = 4000;
const RUMBLE_HZ = 200; // heating, air conditioning and bumped desks sound below this; voices, mostly above

// A browser slows down the clock of a tab nobody is looking at, but not a worker's, so the
// meter keeps up while the teacher presents from another tab.
const everyTick = (run) => {
  const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${EVERY})`], { type: 'text/javascript' }));
  const worker = new Worker(url);
  worker.onmessage = run;
  return () => {
    worker.terminate();
    URL.revokeObjectURL(url);
  };
};

// How loud the room is, from 0 to 1, ten times a second; `onLevel` also gets a way to stop. Nothing is recorded or sent.
export default function useNoise(onLevel) {
  const [status, setStatus] = useState('off'); // off | asking | on | denied | none | busy | lost | error
  const [muted, setMuted] = useState(false);
  const live = useRef(null);
  const mic = useRef(''); // a number for the microphone's name, to tell two computers apart
  const listener = useRef(onLevel);
  useEffect(() => { listener.current = onLevel; });

  const stop = (why = 'off') => {
    const now = live.current;
    live.current = null;
    if (now) {
      now.quit();
      now.stream.getTracks().forEach((t) => t.stop());
      now.context.close().catch(() => {});
    }
    setMuted(false);
    setStatus(why);
  };
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stop();
    };
  }, []);

  // Resolves to true once it's listening.
  const start = async () => {
    if (live.current || status === 'asking') return Boolean(live.current);
    setStatus('asking');
    try {
      // The browser's own cleaning would hide exactly the noise to be measured.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (gone.current) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      const context = new AudioContext();
      const meter = context.createAnalyser();
      meter.fftSize = 2048;
      const noRumble = new BiquadFilterNode(context, { type: 'highpass', frequency: RUMBLE_HZ });
      context.createMediaStreamSource(stream).connect(noRumble).connect(meter);
      const data = new Float32Array(meter.fftSize);
      let level = 0;
      let heardAt = performance.now();
      const quit = everyTick(() => {
        meter.getFloatTimeDomainData(data);
        const db = 20 * Math.log10(Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length) || 1e-6);
        if (db > DEAF_DB) heardAt = performance.now();
        setMuted(performance.now() - heardAt > DEAF_AFTER);
        const now = Math.min(1, Math.max(0, (db - QUIET_DB) / (LOUD_DB - QUIET_DB)));
        level += (now - level) * (now > level ? 0.45 : 0.12); // up quickly, down slowly
        listener.current(level, stop);
      });
      live.current = { stream, context, quit };
      mic.current = String([...stream.getTracks()[0].label].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 99991, 7));
      stream.getTracks()[0].onended = () => stop('lost'); // unplugged, or the permission taken back
      if (context.state === 'suspended') context.resume();
      setStatus('on');
      return true;
    } catch (err) {
      const why = { NotAllowedError: 'denied', NotFoundError: 'none', NotReadableError: 'busy' }[err.name] || 'error';
      if (!gone.current) setStatus(why);
      return false;
    }
  };
  return { status, muted, mic, start, stop };
}
