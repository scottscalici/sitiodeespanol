import { useEffect, useState } from 'react';
import { fotoUrl } from '../../utils/oral';

// One of the IB photos, read from the teacher's private records.
export default function Foto({ foto, className = '' }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let cancelled = false;
    fotoUrl(foto.id)
      .then((found) => !cancelled && setUrl(found))
      .catch((err) => console.error('Error loading the photo:', err));
    return () => {
      cancelled = true;
    };
  }, [foto.id]);
  return url
    ? <img src={url} alt={foto.descripcion} width={foto.w} height={foto.h} className={className} />
    : <span role="img" aria-label={foto.descripcion} className={`block bg-stone-700 ${className}`} />;
}
