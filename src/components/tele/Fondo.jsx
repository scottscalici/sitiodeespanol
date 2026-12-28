import { useEffect, useState } from 'react';
import { photoOf } from '../../utils/telePlaces';

// The photo behind everything. A new one fades in over the last once it has arrived;
// until the first one does, or without a connection, the page's own evening sky shows.
export default function Fondo({ place }) {
  const [shown, setShown] = useState([]);
  useEffect(() => {
    if (!place) return undefined;
    let live = true;
    photoOf(place.id)
      .then(async (src) => {
        if (!src) return;
        const img = new Image();
        img.src = src;
        await img.decode();
        if (live) setShown((old) => (old.at(-1)?.src === src ? old : [...old.slice(-1), { src, at: place.at }]));
      })
      .catch((err) => console.error('Error loading the photo:', err));
    return () => { live = false; };
  }, [place]);
  return <div aria-hidden="true" className="tl-bg">{shown.map(({ src, at }) => <img key={src} src={src} alt="" style={{ objectPosition: at }} />)}</div>;
}
