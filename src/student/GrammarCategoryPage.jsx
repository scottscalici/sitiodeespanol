import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getCachedCollection } from '../utils/firestoreCache';
import NoteSheets from '../components/imprenta/NoteSheets';
import { WoodTitle } from '../components/imprenta/TypeLine';
import PrintShop from '../components/scenes/PrintShop';

// Fallback category hub for a category that has no `type: 'landing'` note
// yet: just the category's own notes, so a drawer never leads to a dead end
// while the teacher is still building out a topic. Once a landing note exists
// for the category, GrammarIndexPage links straight to it instead of here.
export default function GrammarCategoryPage() {
  const { categoryName } = useParams();
  const [pages, setPages] = useState(null);

  useEffect(() => {
    getCachedCollection('grammar_pages')
      .then(setPages)
      .catch((err) => {
        console.error('Error loading category:', err);
        setPages([]);
      });
  }, []);

  const label = decodeURIComponent(categoryName || '');
  const notes = (pages || [])
    .filter((p) => p.type !== 'landing' && (p.category || 'General').toLowerCase() === label.toLowerCase())
    .map((page) => ({ id: page.id, title: page.title || page.id, page }))
    .sort((a, b) => a.title.localeCompare(b.title));

  return (
    <div className="relative min-h-screen font-sans text-white">
      <PrintShop />
      <div className="relative z-10 mx-auto w-full max-w-4xl px-4 pt-6 pb-32 text-left">
        <Link to="/gramatica" className="mb-8 inline-block py-2 font-bold text-white">← Todos los temas</Link>
        <WoodTitle max={2.6}>{label}</WoodTitle>
        <div className="mt-8">{pages === null ? <p className="text-lg">Abriendo el cajón…</p> : <NoteSheets notes={notes} />}</div>
      </div>
    </div>
  );
}
