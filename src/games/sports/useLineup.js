import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import useClassDays from '../../hooks/useClassDays';
import { getCachedBucketedItem, getCachedDoc } from '../../utils/firestoreCache';
import { fetchVisibility } from '../../utils/pasapalabraAccess';
import { getDefaultTextbook, getCanonicalTextbookName } from '../../utils/textbookAccess';
import { getVocabUnitWord } from '../../utils/vocabUnitLabel';
import { VERB_IDS, verbItems, wordItems } from './questions';

const GAME_VERBS = 16;

// "descubre_2_ch4" -> "Descubre 2, Lección 4"
const chapterOf = (id) => {
  const [, book, number] = id.match(/^(.*)_ch(.+)$/) || [null, id, ''];
  const name = getCanonicalTextbookName(book.replace(/_/g, ' '));
  return { id, book: name, label: `${getVocabUnitWord(name)} ${number}` };
};

// Who may play, the chapters the student's class has had so far (from the vocab
// calendar, newest last), and what a game asks about.
export default function useLineup(game) {
  const { userData } = useAuth();
  const { course, days, ready } = useClassDays();
  const isAdmin = userData?.role === 'admin';
  const [loaded, setLoaded] = useState(null); // { open, calendar } | { failed }

  useEffect(() => {
    Promise.all([isAdmin || fetchVisibility().then((visible) => visible[game]), getCachedDoc('curriculum_tracks', 'vocab_master')])
      .then(([open, calendar]) => setLoaded({ open, calendar }))
      .catch((err) => {
        console.error('Error loading the game:', err);
        setLoaded({ failed: true });
      });
  }, [isAdmin, game]);

  const chapters = useMemo(() => {
    const today = Math.max(0, ...days.keys());
    const byDay = Object.entries(loaded?.calendar?.[course] || {}).sort(([a], [b]) => a - b);
    const had = byDay.filter(([dia]) => Number(dia) <= today);
    const ids = [...new Set((had.length ? had : byDay.slice(0, 1)).flatMap(([, list]) => list))];
    return (ids.length ? ids : [`${getDefaultTextbook(course).replace(/\s+/g, '_').toLowerCase()}_ch1`]).map(chapterOf);
  }, [loaded, course, days]);

  const status = !loaded || !ready ? 'loading' : loaded.failed ? 'error' : loaded.open ? 'ready' : 'hidden';
  return { status, chapters };
}

export const fetchItems = async ({ kind, chapters, tense }) => {
  if (kind === 'words') return wordItems((await Promise.all(chapters.map((id) => getCachedDoc('vocab_bundles', id)))).filter(Boolean));
  const ids = [...VERB_IDS].sort(() => Math.random() - 0.5).slice(0, GAME_VERBS);
  return verbItems((await Promise.all(ids.map((id) => getCachedBucketedItem('verbs', id)))).filter(Boolean), tense);
};
