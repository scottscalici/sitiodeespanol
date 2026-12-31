import { useEffect, useState } from 'react';
import { fotoUrl } from '../../utils/oral';

// A photo for the oral. Only the free ones have an address (`imagen`): the others are read from
// records that need a login. `small` is for lists.
export default function Foto({ foto, small, className = '' }) {
  const [read, setRead] = useState(null);
  useEffect(() => {
    if (foto.imagen) return undefined;
    let cancelled = false;
    fotoUrl(foto, small)
      .then((found) => !cancelled && setRead(found))
      .catch((err) => console.error('Error loading the photo:', err));
    return () => {
      cancelled = true;
    };
  }, [foto, small]);
  const url = foto.imagen || read;
  return url
    ? <img src={url} alt={foto.descripcion} width={foto.w} height={foto.h} loading="lazy" className={className} />
    : <span role="img" aria-label={foto.descripcion} className={`block bg-stone-700 ${className}`} />;
}
