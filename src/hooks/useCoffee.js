import { useEffect, useState } from 'react';
import { houseCoffee } from '../utils/cafe';
import { lastSeen, saveSeen } from '../utils/lastSeen';

const CUP_MS = 3 * 60 * 1000;
const SIP_MS = 6000;

// The coffee of one conversation. Opening the page orders it; it goes down a sip
// at a time while the class talks, and `refill` (another topic) fills it again.
// Nothing is saved but the student's usual, in this browser.
export default function useCoffee(conversationId) {
  const [kind, setKind] = useState(() => lastSeen('cafe') || houseCoffee(conversationId));
  const [pour, setPour] = useState(0);
  const [level, setLevel] = useState(0);

  useEffect(() => {
    const served = Date.now();
    const frame = requestAnimationFrame(() => setLevel(1));
    const sips = setInterval(() => {
      const left = Math.max(0, 1 - (Date.now() - served) / CUP_MS);
      setLevel(left);
      if (!left) clearInterval(sips);
    }, SIP_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(sips);
    };
  }, [pour]);

  const refill = () => setPour((n) => n + 1);
  const order = (id) => {
    setKind(id);
    saveSeen('cafe', id);
    refill();
  };
  return { kind, level, pour, refill, order };
}
