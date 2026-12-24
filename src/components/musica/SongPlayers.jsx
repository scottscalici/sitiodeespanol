import { useEffect, useRef } from 'react';

// The YouTube and Spotify players, each telling the page what it is doing:
// onState('idle' | 'playing' | 'paused'). The players themselves never wait for
// that: if the script that reports it can't load, they still play and simply
// say nothing, so the record stays still.

let youtubeApi;
const loadYouTube = () =>
  (youtubeApi ||= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    addScript('https://www.youtube.com/iframe_api', reject);
  }).catch((err) => {
    youtubeApi = null; // so the next song tries again
    throw err;
  }));

let spotifyApi;
const loadSpotify = () =>
  (spotifyApi ||= new Promise((resolve, reject) => {
    window.onSpotifyIframeApiReady = resolve;
    addScript('https://open.spotify.com/embed/iframe-api/v1', reject);
    setTimeout(() => reject(new Error('Spotify took too long')), 4000);
  }).catch((err) => {
    spotifyApi = null;
    throw err;
  }));

function addScript(src, onError) {
  const script = document.createElement('script');
  script.src = src;
  script.async = true;
  script.onerror = () => onError(new Error(`Could not load ${src}`));
  document.head.appendChild(script);
}

export function YouTubePlayer({ id, title, onState }) {
  const frame = useRef(null);
  useEffect(() => {
    let gone = false;
    loadYouTube()
      .then((YT) => {
        if (gone || !frame.current) return;
        new YT.Player(frame.current, {
          events: {
            onStateChange: ({ data }) => {
              const state = { 0: 'idle', 1: 'playing', 2: 'paused' }[data];
              if (state && !gone) onState(state);
            },
          },
        });
      })
      .catch((err) => console.warn('The record will not spin with this video:', err.message));
    return () => {
      gone = true;
      onState('idle');
    };
  }, [id, onState]);
  return (
    <iframe
      key={id}
      ref={frame}
      className="block w-full aspect-video rounded-xl bg-black border-0"
      src={`https://www.youtube.com/embed/${id}?enablejsapi=1&rel=0&origin=${encodeURIComponent(window.location.origin)}`}
      title={`Video: ${title}`}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
  );
}

export function SpotifyPlayer({ id, title, onState }) {
  const box = useRef(null);
  useEffect(() => {
    const holder = box.current;
    let gone = false;
    let last = null;
    loadSpotify()
      .then((api) => {
        if (gone) return;
        const place = holder.appendChild(document.createElement('div')); // Spotify swaps this for its player
        api.createController(place, { uri: `spotify:track:${id}`, width: '100%', height: 152 }, (controller) => {
          // This comes every second while it plays.
          controller.addListener('playback_update', ({ data }) => {
            const state = !data.isPaused ? 'playing' : data.position > 0 && data.position < data.duration ? 'paused' : 'idle';
            if (gone || state === last) return;
            last = state;
            onState(state);
          });
        });
      })
      .catch(() => {
        if (gone) return;
        const frame = document.createElement('iframe');
        Object.assign(frame, { src: `https://open.spotify.com/embed/track/${id}`, width: '100%', height: '152', title: `Spotify: ${title}`, allow: 'autoplay; encrypted-media' });
        frame.style.border = '0';
        holder.appendChild(frame);
      });
    return () => {
      gone = true;
      holder.replaceChildren();
      onState('idle');
    };
  }, [id, title, onState]);
  return <div ref={box} className="w-full h-[152px] rounded-xl overflow-hidden" />;
}
