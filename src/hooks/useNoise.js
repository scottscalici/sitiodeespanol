import { useEffect, useRef, useState } from 'react';
import { LOUD_DB, QUIET_DB } from '../utils/ruido';

const EVERY = 100;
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

// The browser's own cleaning would hide exactly the noise to be measured. Only `noMusic` uses
// a part of it: it takes away what this same computer is playing, as in a video call.
const openMic = (noMusic) => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: noMusic, noiseSuppression: false, autoGainControl: false } });

// Reads how loud a microphone is now: { db, level }, the level from 0 to 1.
const meterFor = (context, stream) => {
  const meter = context.createAnalyser();
  meter.fftSize = 2048;
  const noRumble = new BiquadFilterNode(context, { type: 'highpass', frequency: RUMBLE_HZ });
  context.createMediaStreamSource(stream).connect(noRumble).connect(meter);
  const data = new Float32Array(meter.fftSize);
  let level = 0;
  return () => {
    meter.getFloatTimeDomainData(data);
    const db = 20 * Math.log10(Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length) || 1e-6);
    const now = Math.min(1, Math.max(0, (db - QUIET_DB) / (LOUD_DB - QUIET_DB)));
    level += (now - level) * (now > level ? 0.45 : 0.12); // up quickly, down slowly
    return { db, level };
  };
};

// How loud the room is, from 0 to 1, ten times a second. `onLevel` also gets a way to stop
// and, after `removeMusic(true)`, the level without the music. Nothing is recorded or sent.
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
      [now.stream, now.clean?.stream].forEach((s) => s?.getTracks().forEach((t) => t.stop()));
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
      const stream = await openMic(false);
      if (gone.current) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      const context = new AudioContext();
      const read = meterFor(context, stream);
      let heardAt = performance.now();
      const quit = everyTick(() => {
        const { db, level } = read();
        if (db > DEAF_DB) heardAt = performance.now();
        setMuted(performance.now() - heardAt > DEAF_AFTER);
        listener.current(level, stop, live.current?.clean?.read().level ?? null);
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

  // A second reading of the same microphone, without the music. The first one never changes.
  const removeMusic = async (on) => {
    const now = live.current;
    if (!now || Boolean(now.removing) === on) return;
    now.removing = on;
    if (!on) {
      now.clean?.stream.getTracks().forEach((t) => t.stop());
      now.clean = null;
      return;
    }
    try {
      const stream = await openMic(true);
      if (live.current === now && now.removing && !now.clean) now.clean = { stream, read: meterFor(now.context, stream) };
      else stream.getTracks().forEach((t) => t.stop());
    } catch (err) {
      console.error('No reading without the music:', err); // the ordinary one is enough
    }
  };
  return { status, muted, mic, start, stop, removeMusic };
}
