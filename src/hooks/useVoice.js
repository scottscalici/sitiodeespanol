import { useEffect, useRef, useState } from 'react';

const REGION = { espana: 'es-ES', mexico: 'es-MX', 'estados unidos': 'es-US', argentina: 'es-AR', colombia: 'es-CO', chile: 'es-CL' };
const synth = () => (typeof window === 'undefined' ? null : window.speechSynthesis);

// Reads sentences aloud with the browser's Spanish voices. Each speaker gets a voice of
// their own; with only one voice on the computer, they are told apart by pitch.
export default function useVoice(sentences, country, onEnd) {
  const [voices, setVoices] = useState(() => synth()?.getVoices() || []);
  const [waited, setWaited] = useState(false);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const run = useRef(0); // a stopped voice still reports that it ended: only the latest run counts

  useEffect(() => {
    const s = synth();
    if (!s) return undefined;
    const load = () => setVoices(s.getVoices());
    s.addEventListener?.('voiceschanged', load);
    const t = setTimeout(() => setWaited(true), 2500);
    return () => {
      s.removeEventListener?.('voiceschanged', load);
      clearTimeout(t);
      run.current += 1;
      s.cancel();
    };
  }, []);

  const spanish = voices.filter((v) => /^es([-_]|$)/i.test(v.lang));
  const wanted = REGION[country];
  const score = (v) => (v.lang.replace('_', '-') === wanted ? 0 : /es[-_](US|MX|419)/i.test(v.lang) ? 1 : 2);
  const ranked = [...spanish].sort((a, b) => score(a) - score(b));
  const people = [...new Set(sentences.map((s) => s.quien))];

  const say = (i, slow, mine) => {
    const s = synth();
    if (mine !== run.current) return;
    if (i >= sentences.length) {
      setPlaying(false);
      setAt(0);
      onEnd?.();
      return;
    }
    setAt(i);
    const who = people.indexOf(sentences[i].quien);
    const u = new SpeechSynthesisUtterance(sentences[i].texto);
    const voice = ranked[who % ranked.length];
    if (voice) u.voice = voice;
    u.lang = voice?.lang || 'es-US';
    u.rate = slow ? 0.7 : 0.92;
    u.pitch = ranked.length > who ? 1 : [1, 0.75, 1.25][who % 3];
    u.onend = () => say(i + 1, slow, mine);
    u.onerror = (e) => {
      if (mine === run.current && !['canceled', 'interrupted'].includes(e.error)) setPlaying(false);
    };
    s.speak(u);
  };
  const play = (from, slow) => {
    run.current += 1;
    synth().cancel();
    setPlaying(true);
    say(Math.max(0, from), slow, run.current);
  };
  const stop = () => {
    run.current += 1;
    synth().cancel();
    setPlaying(false);
  };

  return { at, playing, play, stop, missing: !synth() || (waited && !spanish.length), loading: !waited && !spanish.length };
}
