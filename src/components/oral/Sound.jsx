import { useEffect, useRef, useState } from 'react';

// Chrome's recordings don't say how long they are, so the player shows 0:00 and can't skip
// ahead until it has been sent to the end once.
export function Player({ src, label }) {
  const ref = useRef(null);
  const measure = () => {
    const audio = ref.current;
    if (audio.duration !== Infinity) return;
    const back = () => {
      if (audio.duration === Infinity) return;
      audio.removeEventListener('durationchange', back);
      audio.currentTime = 0;
    };
    audio.addEventListener('durationchange', back);
    audio.currentTime = 1e101;
  };
  return <audio ref={ref} src={src} controls onLoadedMetadata={measure} aria-label={label} className="block h-12 w-full" />;
}

// A saved recording: it's downloaded when somebody asks to hear it.
export function SavedSound({ load, label, children }) {
  const [url, setUrl] = useState(null);
  const [status, setStatus] = useState('idle');
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  if (url) return <Player src={url} label={label} />;
  return (
    <button
      type="button"
      disabled={status === 'loading'}
      onClick={async () => {
        setStatus('loading');
        try {
          setUrl(URL.createObjectURL(await load()));
        } catch (err) {
          console.error('Error loading the recording:', err);
          setStatus('error');
        }
      }}
      className="min-h-11 rounded-lg bg-stone-900 px-4 py-2 font-bold text-white hover:bg-stone-700"
    >
      {status === 'loading' ? 'Cargando…' : status === 'error' ? 'No cargó. Otra vez' : children}
    </button>
  );
}
