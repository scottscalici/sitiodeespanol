import { useState } from 'react';

// The first picture that loads, or nothing if none of them does.
export default function VideoPicture({ pictures, className, children = null }) {
  const [at, setAt] = useState(0);
  if (!pictures[at]) return children;
  return <img key={pictures[at]} src={pictures[at]} alt="" loading="lazy" referrerPolicy="no-referrer" className={className} onError={() => setAt(at + 1)} />;
}
