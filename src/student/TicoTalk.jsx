import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import VideoPicture from '../components/video/VideoPicture';
import { useAuth } from '../context/AuthContext';
import useDone from '../hooks/useDone';
import { lastSeen, saveSeen } from '../utils/lastSeen';
import { youtubeWorks } from '../utils/playerScripts';
import { awardPoints } from '../utils/pointsHelper';
import { fetchClips, fetchSheet, joinClips } from '../utils/ticotalk';
import { videoPictures, videoSource } from '../utils/videos';

const WATCH_SECONDS = 8; // for the clip's point (or the whole clip, if it's shorter)
const POINTS = 1;
const SEEN = 'tico:vistos';
const PAID = 'tico:pagados';
const REACTIONS = ['¡Qué risa!', '¡Qué rico!', '¡No me digas!', '¡Pura vida!', '¡Qué padre!'];
const RING = 2 * Math.PI * 21;

const STYLES = `
.tico-feed { scrollbar-width: none; overscroll-behavior: contain; }
.tico-feed::-webkit-scrollbar { display: none; }
.tico-ring { animation: tico-ring linear both; animation-play-state: var(--ring); }
@keyframes tico-ring { from { stroke-dashoffset: ${RING}; } to { stroke-dashoffset: 0; } }
.tico-word { animation: tico-word 1.9s cubic-bezier(.2,.8,.3,1) both; }
@keyframes tico-word { 0% { opacity: 0; transform: translate(-50%, 40px) rotate(var(--tilt)) scale(.5); } 18% { opacity: 1; transform: translate(-50%, 0) rotate(var(--tilt)) scale(1.08); } 70% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -190px) rotate(var(--tilt)); } }
.tico-heart { animation: tico-heart .35s cubic-bezier(.2,1.8,.4,1) both; }
@keyframes tico-heart { from { transform: scale(.6); } }
@media (prefers-reduced-motion: reduce) { .tico-ring, .tico-heart { animation-duration: .01s; } .tico-word { animation: tico-still 1.6s both; } @keyframes tico-still { 0%, 90% { opacity: 1; transform: translate(-50%, 0); } 100% { opacity: 0; transform: translate(-50%, 0); } } }
`;

const player = (clip, source, sound) => {
  if (source.kind !== 'youtube') return source.url;
  const from = clip.start ? `&start=${clip.start}` : '';
  const to = clip.end ? `&end=${clip.end}` : '';
  return `${source.url}?autoplay=1&mute=${sound ? 0 : 1}&playsinline=1&rel=0&loop=1&playlist=${source.id}${from}${to}`;
};

// One clip, as tall as the screen. Only the one being watched has a player in it; the
// others show their picture. Drive's player keeps every touch to itself, so the
// caption and the strip above the video are where a finger can swipe.
function Clip({ clip, active, liked, onLike, onSeen, onPaid, paid, sound, onSound }) {
  const { source } = clip;
  const [words, setWords] = useState([]);
  const [here, setHere] = useState(!document.hidden);
  const [arrived, setArrived] = useState(false);
  const length = clip.end ? clip.end - (clip.start || 0) : WATCH_SECONDS;
  const seconds = Math.max(1, Math.min(WATCH_SECONDS, length));
  const left = useRef(seconds * 1000);

  useEffect(() => {
    const change = () => setHere(!document.hidden);
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);
  // Counts only the time this clip is on the screen.
  useEffect(() => {
    if (!active) return;
    onSeen(clip.id);
    if (paid || !here) return;
    const start = Date.now();
    const timer = setTimeout(() => onPaid(clip.id), left.current);
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - start;
    };
  }, [active, here, paid, clip.id, onSeen, onPaid]);

  const say = (word) => setWords((now) => [...now.slice(-3), { word, key: Date.now(), at: 30 + Math.random() * 40, tilt: Math.random() * 14 - 7 }]);
  const pictures = clip.pictures;

  return (
    <section className="tico-clip relative flex h-dvh snap-start snap-always flex-col items-center justify-center overflow-hidden pt-28 pb-3 lg:flex-row lg:gap-8 lg:pt-20 lg:pb-6" aria-label={clip.title}>
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden opacity-40">
        <VideoPicture pictures={pictures} className="h-full w-full scale-125 object-cover blur-2xl" />
      </div>
      <div className="relative aspect-[9/16] min-h-0 max-w-[calc(100vw-1.5rem)] flex-1 overflow-hidden rounded-2xl bg-black shadow-2xl ring-1 ring-white/20 lg:h-full lg:max-w-none lg:flex-none">
        {!(active && arrived) && (
          <VideoPicture pictures={pictures} className="absolute inset-0 h-full w-full object-cover">
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#0d5c63] to-[#04222b] p-6 text-center text-3xl leading-tight font-black">{clip.title}</div>
          </VideoPicture>
        )}
        {active && (source.kind === 'file' ? (
          <video src={source.url} autoPlay loop playsInline controls muted={!sound} onLoadedData={() => setArrived(true)} className="absolute inset-0 h-full w-full bg-black object-contain" aria-label={clip.title} />
        ) : (
          <iframe key={sound ? 'on' : 'off'} src={player(clip, source, sound)} title={clip.title} onLoad={() => setArrived(true)} className="absolute inset-0 h-full w-full border-0" style={{ opacity: arrived ? 1 : 0 }} allow="autoplay; fullscreen; encrypted-media" allowFullScreen />
        ))}
        <div className="absolute inset-x-0 top-0 h-14" /> {/* swipes from here too, and covers Drive's own button */}
        {words.map((w) => (
          <span key={w.key} className="tico-word pointer-events-none absolute bottom-1/4 rounded-xl bg-[#ffd84d] px-4 py-2 text-2xl font-black whitespace-nowrap text-stone-900 shadow-xl" style={{ left: `${w.at}%`, '--tilt': `${w.tilt}deg` }}>{w.word}</span>
        ))}
      </div>

      <div className="relative z-10 flex w-full max-w-[min(100vw,28rem)] flex-col gap-2 px-3 pt-3 text-left lg:w-80 lg:gap-5 lg:p-0">
        <div className="flex items-center gap-3 lg:flex-col lg:items-start">
          <div className="min-w-0 flex-1">
            <h2 className="m-0! line-clamp-2 text-lg! leading-tight! font-black! tracking-tight! break-words text-white! lg:line-clamp-none lg:text-3xl!">{clip.title}</h2>
            {clip.cat && <p className="m-0! font-bold text-[#7be0d6] lg:mt-1! lg:text-lg">#{clip.cat}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {source.kind !== 'drive' && (
              <button type="button" onClick={onSound} aria-pressed={sound} aria-label={sound ? 'Quitar el sonido' : 'Poner el sonido'} className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white/15 hover:bg-white/30">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />{sound ? <path d="M16.500 8.500a5 5 0 010 7M19 6a9 9 0 010 12" /> : <path d="M17 9.500l5 5M22 9.500l-5 5" />}</svg>
              </button>
            )}
            <button type="button" onClick={onLike} aria-pressed={liked} aria-label={liked ? 'Quitar de favoritos' : 'Guardar en favoritos'} className="relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-white/15 hover:bg-white/30">
              <svg viewBox="0 0 48 48" aria-hidden="true" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="4">
                {paid ? (
                  <circle cx="24" cy="24" r="21" stroke="#ffd84d" />
                ) : active && (
                  <circle className="tico-ring" cx="24" cy="24" r="21" stroke="#ffd84d" strokeLinecap="round" strokeDasharray={RING} style={{ animationDuration: `${seconds}s`, '--ring': here ? 'running' : 'paused' }} />
                )}
              </svg>
              <svg key={liked} viewBox="0 0 24 24" aria-hidden="true" className={`relative h-7 w-7 ${liked ? 'tico-heart' : ''}`} fill={liked ? '#ff4d67' : 'none'} stroke={liked ? '#ff4d67' : 'currentColor'} strokeWidth="2.200" strokeLinejoin="round"><path d="M12 20.500S3 15 3 8.800A4.800 4.800 0 0112 6.500a4.800 4.800 0 019 2.300C21 15 12 20.500 12 20.500z" /></svg>
            </button>
            {paid && active && <span className="text-lg font-black text-[#ffd84d]">+{POINTS}</span>}
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-wrap" role="group" aria-label="Reacciona en español">
          {REACTIONS.map((word) => (
            <button key={word} type="button" onClick={() => say(word)} className="min-h-11 shrink-0 cursor-pointer rounded-full bg-white/15 px-4 font-bold whitespace-nowrap hover:bg-white hover:text-stone-900">{word}</button>
          ))}
        </div>
      </div>
    </section>
  );
}

const shuffled = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

export default function TicoTalk() {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid;
  const { done: likes, mark } = useDone('tico');
  const [clips, setClips] = useState(null);
  const [youtube, setYoutube] = useState(null); // null until a clip needs to know
  const [tab, setTab] = useState('');
  const [saved, setSaved] = useState([]); // the favorites, as they were when the tab opened
  const [active, setActive] = useState(null);
  const [sound, setSound] = useState(false);
  const today = new Date().toLocaleDateString('en-CA');
  const [paid, setPaid] = useState(() => {
    const was = lastSeen(PAID);
    return was?.day === today ? was.ids : [];
  });
  const feed = useRef(null);

  useEffect(() => {
    let gone = false;
    const seen = new Set(lastSeen(SEEN) || []);
    // New ones first, in another order every time.
    const deal = (list) => {
      const mixed = shuffled(list.filter((c) => c.tico).map((c) => ({ ...c, title: c.title || 'Video', source: videoSource(c.url) })).filter((c) => c.source).map((c) => ({ ...c, pictures: videoPictures(c.source) })));
      return [...mixed.filter((c) => !seen.has(c.id)), ...mixed.filter((c) => seen.has(c.id))];
    };
    (async () => {
      const known = await fetchClips().catch(() => []);
      if (!gone && known.length) setClips(deal(known));
      // Whatever the teacher added to the Sheet since then goes at the end.
      const sheet = await fetchSheet().catch((err) => {
        console.error('Error loading the Sheet:', err);
        return [];
      });
      if (gone) return;
      const more = joinClips(known, sheet).slice(known.length);
      setClips((now) => [...(now || []), ...deal(more)]);
    })();
    return () => {
      gone = true;
    };
  }, []);

  const asksYouTube = clips?.some((c) => c.source.kind === 'youtube');
  useEffect(() => {
    if (asksYouTube) youtubeWorks().then(setYoutube);
  }, [asksYouTube]);

  // Where the school blocks YouTube, its clips don't take up a turn.
  const usable = useMemo(() => (clips || []).filter((c) => c.source.kind !== 'youtube' || youtube), [clips, youtube]);
  const cats = useMemo(() => [...new Set(usable.map((c) => c.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), [usable]);
  const list = useMemo(() => (tab === '♥' ? usable.filter((c) => saved.includes(c.id)) : tab ? usable.filter((c) => c.cat === tab) : usable), [usable, tab, saved]);

  useEffect(() => {
    if (!list.length) return;
    const root = feed.current;
    const watch = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.dataset.id)), { root, threshold: 0.6 });
    root.querySelectorAll('[data-id]').forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [list]);

  const go = (way) => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    feed.current?.scrollBy({ top: way * feed.current.clientHeight, behavior: still ? 'auto' : 'smooth' });
  };
  useEffect(() => {
    const press = (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      go(e.key === 'ArrowDown' ? 1 : -1);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  const [onSeen, onPaid] = useMemo(
    () => [
      (id) => saveSeen(SEEN, [...new Set([...(lastSeen(SEEN) || []), id])].slice(-600)),
      (id) => {
        const was = lastSeen(PAID);
        const ids = was?.day === today ? was.ids : [];
        if (ids.includes(id)) return;
        saveSeen(PAID, { day: today, ids: [...ids, id] });
        setPaid([...ids, id]);
        if (uid) awardPoints(uid, POINTS).catch((err) => console.error('Error awarding TicoTalk points:', err));
      },
    ],
    [today, uid]
  );
  const pick = (next) => {
    if (next === '♥') setSaved(usable.filter((c) => likes[c.id]).map((c) => c.id));
    setTab(next);
    feed.current?.scrollTo(0, 0);
  };
  const waiting = clips === null || (!usable.length && asksYouTube && youtube === null);

  return (
    <div className="fixed inset-0 z-10 bg-[#04171d] text-white">
      <style>{STYLES}</style>
      <header className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-[#04171d] via-[#04171d]/85 to-transparent px-3 pt-3 pb-4 text-left lg:flex lg:items-center lg:gap-5 lg:px-5">
        <div className="flex items-center gap-4">
          <Link to="/recreo" className="inline-flex min-h-11 items-center rounded-full bg-white/15 px-4 font-bold hover:bg-white/30">← Salir</Link>
          <h1 className="m-0! text-2xl! leading-none! font-black! tracking-tight! text-white!">Tico<span className="text-[#ff6b5e]">Talk</span></h1>
        </div>
        <nav aria-label="Qué ver" className="mt-2 flex min-w-0 gap-2 overflow-x-auto lg:mt-0" style={{ scrollbarWidth: 'none' }}>
          {[['', 'Para ti'], ['♥', 'Favoritos'], ...cats.map((c) => [c, c])].map(([key, name]) => (
            <button key={key} type="button" aria-pressed={tab === key} onClick={() => pick(key)} className={`min-h-11 shrink-0 cursor-pointer rounded-full px-4 font-bold whitespace-nowrap ${tab === key ? 'bg-white text-stone-900' : 'bg-white/15 hover:bg-white/30'}`}>{name}</button>
          ))}
        </nav>
      </header>
      {list.length ? (
        <div ref={feed} key={tab} className="tico-feed h-dvh snap-y snap-mandatory overflow-y-auto">
          {list.map((clip) => (
            <div key={clip.id} data-id={clip.id} className="snap-start">
              <Clip clip={clip} active={active === clip.id} liked={!!likes[clip.id]} onLike={() => mark(clip.id, likes[clip.id] ? null : new Date().toISOString())} paid={paid.includes(clip.id)} onSeen={onSeen} onPaid={onPaid} sound={sound} onSound={() => setSound(!sound)} />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex h-dvh flex-col items-center justify-center gap-3 p-8 text-center text-xl font-bold">
          {waiting ? (
            <p>Buscando videos…</p>
          ) : tab === '♥' ? (
            <p>Todavía no tienes favoritos. Toca el corazón de un video para guardarlo aquí.</p>
          ) : (
            <>
              <p>No hay videos ahora.</p>
              <button type="button" onClick={() => window.location.reload()} className="min-h-11 cursor-pointer rounded-full bg-[#ffd84d] px-5 text-stone-900">Intentar otra vez</button>
            </>
          )}
        </div>
      )}
      {list.length > 1 && (
        <div className="absolute right-5 bottom-5 z-20 hidden gap-2 lg:flex">
          {[[-1, 'Video anterior', 'M5 15l7-7 7 7'], [1, 'Video siguiente', 'M5 9l7 7 7-7']].map(([way, label, d]) => (
            <button key={way} type="button" onClick={() => go(way)} aria-label={label} className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white text-stone-900 hover:bg-[#ffd84d]">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
