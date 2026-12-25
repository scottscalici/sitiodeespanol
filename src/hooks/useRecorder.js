import { useCallback, useEffect, useRef, useState } from 'react';

export const canRecord = () => typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
const BITS = 24000; // clear enough for a voice: about 180 KB a minute
const EVERY = 100;

// One recording from the microphone. `bars` is the loudness every tenth of a second (0 to 1),
// so the drawing of the sound is the student's real voice. Stops by itself at `max` seconds.
export default function useRecorder(max) {
  const [status, setStatus] = useState('idle'); // idle | asking | recording | done | denied | error
  const [seconds, setSeconds] = useState(0);
  const [bars, setBars] = useState([]);
  const [clip, setClip] = useState(null); // { blob, url, seconds, silent }
  const live = useRef(null);

  const release = useCallback(() => {
    const now = live.current;
    if (!now) return;
    live.current = null;
    clearInterval(now.timer);
    now.stream.getTracks().forEach((t) => t.stop());
    now.context.close().catch(() => {});
  }, []);

  const stop = useCallback(() => {
    if (live.current?.recorder.state === 'recording') live.current.recorder.stop();
  }, []);

  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stop();
      release();
    };
  }, [stop, release]);
  useEffect(() => () => clip && URL.revokeObjectURL(clip.url), [clip]);

  const start = async () => {
    if (status === 'asking' || status === 'recording') return;
    setStatus('asking');
    setClip(null);
    setBars([]);
    setSeconds(0);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (gone.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(analyser);
      const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: BITS });
      const chunks = [];
      const samples = new Uint8Array(analyser.fftSize);
      const began = performance.now();
      const elapsed = () => Math.min(max, (performance.now() - began) / 1000);
      let loudest = 0;
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        const length = elapsed();
        release();
        if (gone.current) return;
        const blob = new Blob(chunks, { type: (recorder.mimeType || mimeType || 'audio/webm').split(';')[0] });
        setSeconds(length);
        setClip({ blob, url: URL.createObjectURL(blob), seconds: length, silent: loudest < 0.03 });
        setStatus('done');
      };
      const timer = setInterval(() => {
        analyser.getByteTimeDomainData(samples);
        const loud = samples.reduce((top, v) => Math.max(top, Math.abs(v - 128)), 0) / 128;
        loudest = Math.max(loudest, loud);
        setBars((b) => [...b, loud]);
        setSeconds(elapsed());
        if (elapsed() >= max) stop();
      }, EVERY);
      live.current = { stream, context, recorder, timer };
      recorder.start(1000);
      setStatus('recording');
    } catch (err) {
      release();
      if (gone.current) return;
      console.error('Error with the microphone:', err);
      setStatus(err?.name === 'NotAllowedError' ? 'denied' : 'error');
    }
  };

  return { status, seconds, bars, clip, start, stop };
}
