import { useEffect, useState } from 'react';
import { fotoUrl } from '../../utils/oral';

// A photo for the oral. The real exam's have no address (`imagen`): they are read from the
// teacher's private records.
export default function Foto({ foto, className = '' }) {
  const [secret, setSecret] = useState(null);
  useEffect(() => {
    if (foto.imagen) return undefined;
    let cancelled = false;
    fotoUrl(foto.id)
      .then((found) => !cancelled && setSecret(found))
      .catch((err) => console.error('Error loading the photo:', err));
    return () => {
      cancelled = true;
    };
  }, [foto]);
  const url = foto.imagen || secret;
  return url
    ? <img src={url} alt={foto.descripcion} width={foto.w} height={foto.h} loading="lazy" className={className} />
    : <span role="img" aria-label={foto.descripcion} className={`block bg-stone-700 ${className}`} />;
}
