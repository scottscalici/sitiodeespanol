import { useEffect, useRef } from 'react';
import { YouTubePlayer } from '../musica/SongPlayers';

// Plays a video from wherever it lives (see videoSource). onState('playing' |
// 'paused' | 'idle') as far as it can be known: Drive tells a page nothing, so there
// a tap on its player counts as playing. onBlocked: YouTube can't be reached.
export default function ScreenPlayer({ source, title, onState, onBlocked }) {
  const frame = useRef(null);
  const watched = source.kind !== 'youtube' && source.kind !== 'file';
  useEffect(() => {
    if (!watched) return;
    const tapped = () => setTimeout(() => document.activeElement === frame.current && onState('playing'));
    const left = () => onState('paused');
    window.addEventListener('blur', tapped);
    window.addEventListener('focus', left);
    return () => {
      window.removeEventListener('blur', tapped);
      window.removeEventListener('focus', left);
    };
  }, [watched, onState]);

  if (source.kind === 'youtube') return <YouTubePlayer id={source.id} title={title} onState={onState} onBlocked={onBlocked} />;
  if (source.kind === 'file') {
    return <video src={source.url} controls playsInline className="block aspect-video w-full bg-black" onPlay={() => onState('playing')} onPause={() => onState('paused')} onEnded={() => onState('idle')} aria-label={title} />;
  }
  return <iframe ref={frame} src={source.url} title={`Video: ${title}`} className="block aspect-video w-full border-0 bg-black" allow="autoplay; fullscreen; encrypted-media" allowFullScreen />;
}
