import { useEffect, useState } from 'react';

// The photo behind everything. A new one fades in over the last once it has arrived.
export default function Fondo({ src }) {
  const [shown, setShown] = useState([]);
  useEffect(() => {
    let live = true;
    const img = new Image();
    img.onload = () => live && setShown((old) => (old.at(-1) === src ? old : [...old.slice(-1), src]));
    img.src = src;
    return () => { live = false; };
  }, [src]);
  return <div aria-hidden="true" className="tl-bg">{shown.map((s) => <img key={s} src={s} alt="" />)}</div>;
}
