import { useState } from 'react';

// Things to open one at a time, in any order.
export function useAbrir() {
  const [seen, setSeen] = useState([]);
  const [now, setNow] = useState(null);
  const open = (i) => {
    setNow(i);
    setSeen((list) => (list.includes(i) ? list : [...list, i]));
  };
  return { seen, now, open, clear: () => { setSeen([]); setNow(null); } };
}
