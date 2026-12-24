import { useCallback, useEffect, useRef, useState } from 'react';

// WASD too: many keyboards can't send two arrows and the space bar at once.
const KEYS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
  a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1],
};
const LET_GO_MS = 300;

// Which of the nine places the held arrows point to. Letting go counts a moment
// later, so two arrows released one after the other still mean the corner. On a phone,
// `point` picks a place and it stays. `where` is the same, for reading right now.
export default function useAim(active, onPress) {
  const [aim, setAim] = useState([0, 0]);
  const where = useRef([0, 0]);
  const held = useRef(new Set());
  const press = useRef(onPress);
  useEffect(() => { press.current = onPress; });

  const point = useCallback((zone) => {
    where.current = zone;
    setAim(zone);
  }, []);
  const fromKeys = () => {
    const sum = [...held.current].map((k) => KEYS[k]).reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0]);
    return sum.map(Math.sign);
  };
  const reset = useCallback(() => point(fromKeys()), [point]);

  useEffect(() => {
    let later;
    const keyOf = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const down = (e) => {
      if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (KEYS[keyOf(e)]) {
        if (active) e.preventDefault(); // or the page scrolls
        if (e.repeat) return;
        held.current.add(keyOf(e));
        clearTimeout(later);
        point(fromKeys());
      } else if (active && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        if (!e.repeat) press.current();
      }
    };
    const up = (e) => {
      if (!held.current.delete(keyOf(e))) return;
      clearTimeout(later);
      later = setTimeout(() => point(fromKeys()), LET_GO_MS);
    };
    const leave = () => held.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', leave);
    return () => {
      clearTimeout(later);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', leave);
    };
  }, [active, point]);

  return { aim, where, point, reset };
}
