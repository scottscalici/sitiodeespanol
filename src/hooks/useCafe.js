import { useMemo, useState } from 'react';
import useDone from './useDone';
import { ORDERS } from '../components/cafe/orders';
import { promptsOf, topicOf } from '../utils/cafe';

// The prompts a student marked as practiced in one conversation, and their bill.
// Saved in progress.cafe[id] as { temas: [prompt keys, in order], cuenta }.
export default function useCafe(id, raw) {
  const { done: saved, mark } = useDone('cafe');
  const prompts = useMemo(() => promptsOf(raw).map((p) => ({ ...p, topic: topicOf(p.text) })), [raw]);
  const [latest, setLatest] = useState(-1);
  const [billArriving, setBillArriving] = useState(false);
  const mine = saved[id] || {};
  const done = (mine.temas || []).filter((key) => prompts.some((p) => p.key === key));

  const save = (temas, cuenta) => mark(id, { temas, cuenta: cuenta || null });
  const askForBill = () => {
    setBillArriving(true);
    setLatest(-1);
    save(done, new Date().toISOString());
  };
  const toggle = (key) => {
    const adding = !done.includes(key);
    const temas = adding ? [...done, key] : done.filter((k) => k !== key);
    const all = adding && temas.length === prompts.length && !mine.cuenta;
    setLatest(adding ? temas.length - 1 : -1);
    if (all) setBillArriving(true);
    save(temas, all ? new Date().toISOString() : temas.length ? mine.cuenta : null);
  };
  // What each prompt's button needs.
  const button = (key) => ({ practiced: done.includes(key), onToggle: () => toggle(key), brought: done[latest] === key ? ORDERS[latest]?.name : null });
  return { prompts, done, latest, bill: mine.cuenta, billArriving, askForBill, button };
}
