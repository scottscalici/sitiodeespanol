import { useEffect, useRef, useState } from 'react';

// Counts down one second at a time while `running`, then calls `onEnd` once.
export function useCountdown(running, onEnd) {
  const [left, setLeft] = useState(0);
  const endRef = useRef(onEnd);
  useEffect(() => {
    endRef.current = onEnd; // always the newest version, with the newest score
  });

  useEffect(() => {
    if (!running) return undefined;
    const id = setTimeout(() => {
      setLeft(Math.max(0, left - 1));
      if (left <= 1) endRef.current();
    }, 1000);
    return () => clearTimeout(id);
  }, [running, left]);

  return [left, setLeft];
}
