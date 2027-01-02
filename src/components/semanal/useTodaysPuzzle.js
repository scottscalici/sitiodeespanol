import { useEffect, useState } from 'react';
import { getCachedDoc } from '../../utils/firestoreCache';
import * as colada from '../../utils/colada';
import * as misterio from '../../utils/misterio';
import { SWITCHED_GAMES } from '../../utils/pasapalabraAccess';

// Each weekly puzzle's usual name, and where it keeps the dates it opens on.
const PUZZLES = {
  misterio: { name: misterio.DEFAULT_SETTINGS.name, dates: (saved) => saved?.dates || [] },
  colada: { name: colada.DEFAULT_SETTINGS.name, dates: (saved) => (saved?.puzzles || []).map((p) => p.date) },
};

const findTodays = async () => {
  const games = Object.keys(PUZZLES);
  const [switches, ...saved] = await Promise.all(['pasapalabra', ...games].map((id) => getCachedDoc('config', id)));
  const i = games.findIndex((game, n) => switches?.[SWITCHED_GAMES[game].flag] && PUZZLES[game].dates(saved[n]).includes(misterio.today()));
  return i < 0 ? null : { game: games[i], name: saved[i].name || PUZZLES[games[i]].name };
};

// The weekly puzzle that opens today ({ game, name }, or null), for El Recreo's card
// and page. It goes by the date, not the weekday: a Wednesday without a new puzzle is a normal day.
export default function useTodaysPuzzle() {
  const [puzzle, setPuzzle] = useState(null);
  useEffect(() => {
    findTodays().then(setPuzzle, (err) => console.error("Error looking for today's puzzle:", err));
  }, []);
  return puzzle;
}
