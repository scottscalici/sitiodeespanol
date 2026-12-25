import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { cardsOf, fetchTabuIndex, fetchTabuSet, helpFor, sectionName, shuffled } from '../../utils/tabu';
import TabuCard from './TabuCard';
import TabuEditor from './TabuEditor';

const BUTTON = 'min-h-12 cursor-pointer rounded-lg px-5 py-3 text-lg font-bold';

// Describe a word so the others guess it: any word of the section, from the list or by
// passing cards. `onWord` runs with each new word (it brings more coffee).
export default function TabuGame({ setId, section, course, onWord }) {
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const [set, setSet] = useState(undefined);
  const [help, setHelp] = useState('always');
  const [order, setOrder] = useState([]);
  const [guessed, setGuessed] = useState([]);
  const [covered, setCovered] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [editing, setEditing] = useState(null); // 'card' | 'new'

  useEffect(() => {
    let left = false;
    Promise.all([fetchTabuSet(setId), fetchTabuIndex()])
      .then(([data, index]) => {
        if (left) return;
        setSet(data || null);
        setHelp(helpFor(course, index));
        setOrder(shuffled(cardsOf(data, section).map((c) => c.id)));
      })
      .catch((err) => {
        console.error('Error loading the Tabú cards:', err);
        if (!left) setSet(null);
      });
    return () => {
      left = true;
    };
  }, [setId, section, course]);

  const cards = useMemo(() => cardsOf(set, section), [set, section]);
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
  const card = byId[order[0]];

  if (set === undefined) return <p className="rounded-2xl bg-[#fffdf7] p-6 text-lg">Repartiendo las tarjetas…</p>;
  if (!cards.length && !isAdmin) return <p className="rounded-2xl bg-[#fffdf7] p-6 text-lg font-bold">Estas tarjetas todavía no están listas.</p>;

  const show = (ids, face) => {
    setOrder(ids);
    setCovered(face === 'down' && ids.length > 0);
    setShowHelp(false);
    onWord?.();
  };
  const another = () => show([...order.slice(1), order[0]]);
  const gotIt = () => {
    setGuessed([...guessed, order[0]]);
    // The next one comes face down: this screen may be about to change hands.
    show(order.slice(1), 'down');
  };
  const pick = (id) => {
    setGuessed(guessed.filter((g) => g !== id));
    show([id, ...order.filter((o) => o !== id)]);
    setListOpen(false);
  };
  const again = () => {
    setGuessed([]);
    show(shuffled(cards.map((c) => c.id)));
  };
  const saved = (id, value) => {
    const next = { ...set, cards: { ...set?.cards } };
    if (value) next.cards[id] = value;
    else delete next.cards[id];
    setSet(next);
    if (!value) setOrder(order.filter((o) => o !== id));
    else if (!order.includes(id) && !guessed.includes(id)) setOrder([id, ...order]);
  };

  return (
    <section className="rounded-2xl bg-[#fffdf7] p-4 text-stone-900 shadow-lg ring-1 ring-[#d3bf86] sm:p-7">
      <style>{`@keyframes tabu-carta{from{opacity:0;transform:translateX(2rem) rotate(2deg)}}.tabu-carta{animation:tabu-carta .3s ease-out}@media (prefers-reduced-motion:reduce){.tabu-carta{animation:none}}`}</style>
      <h1 className="text-3xl! font-black! leading-tight! tracking-tight! text-stone-900! m-0! break-words">Tabú: {sectionName(section)}</h1>
      <p className="mt-1! mb-5! text-lg leading-snug">Una persona describe la palabra en español. Los demás la adivinan sin ver la tarjeta. Cambien de turno después de cada palabra.</p>

      {card ? (
        <>
          <TabuCard key={`${card.id}-${covered}-${guessed.length}`} card={card} help={help} showHelp={showHelp} onHelp={() => setShowHelp(true)} covered={covered} onUncover={() => setCovered(false)} />
          {!covered && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={gotIt} className={`${BUTTON} bg-[#1d4a3a] text-white hover:bg-[#163a2d]`}>¡La adivinaron!</button>
              {order.length > 1 && <button type="button" onClick={another} className={`${BUTTON} bg-[#f3ead2] hover:bg-[#e9dbb6]`}>Otra palabra</button>}
            </div>
          )}
        </>
      ) : (
        cards.length > 0 && (
          <div className="rounded-2xl bg-[#f3ead2] p-8 text-center">
            <p className="m-0! mb-4! text-2xl font-black">¡Adivinaron todas!</p>
            <button type="button" onClick={again} className={`${BUTTON} bg-[#1d4a3a] text-white hover:bg-[#163a2d]`}>Empezar otra vez</button>
          </div>
        )
      )}

      {cards.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p role="status" className="m-0! text-lg"><b>{guessed.length}</b> de {cards.length} adivinadas</p>
          <button type="button" onClick={() => setListOpen(!listOpen)} aria-expanded={listOpen} className="min-h-11 cursor-pointer font-bold underline underline-offset-4">{listOpen ? 'Cerrar la lista' : 'Elegir de la lista'}</button>
        </div>
      )}
      {listOpen && (
        <ul className="m-0! mt-2! grid list-none! gap-2 p-0! sm:grid-cols-2">
          {cards.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => pick(c.id)} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-left font-bold ring-1 ring-[#d3bf86] hover:bg-[#f3ead2]">
                <span className="min-w-0 break-words">{c.palabra}</span>
                {guessed.includes(c.id) && <span className="shrink-0 text-[#1d4a3a]" aria-label="adivinada">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {isAdmin && (
        <div className="mt-5 flex flex-wrap gap-4 border-t border-[#d3bf86] pt-3">
          {card && <button type="button" onClick={() => setEditing('card')} className="min-h-11 cursor-pointer font-bold underline underline-offset-4">Editar esta tarjeta</button>}
          <button type="button" onClick={() => setEditing('new')} className="min-h-11 cursor-pointer font-bold underline underline-offset-4">Añadir una palabra</button>
        </div>
      )}
      {editing && <TabuEditor setId={setId} section={section} card={editing === 'card' ? card : null} onSaved={saved} onClose={() => setEditing(null)} />}
    </section>
  );
}
