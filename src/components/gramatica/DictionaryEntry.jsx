import { Link } from 'react-router-dom';
import { renderFormattedText } from '../../utils/formattedText';
import { syllabify } from '../../utils/syllabify';

// One dictionary-style entry (see buildDictionaryEntries): the topic, linked to its
// main page, its syllables, the numbered things introduced and reviewed, and a
// "V." line (véase) for each note linked that day.
export default function DictionaryEntry({ entry }) {
  return (
    <article className="relative bg-white border border-stone-200 rounded-xl p-5 text-left shadow-sm">
      {entry.category && (
        <div className="flex flex-wrap items-baseline gap-2 mb-2">
          <Link to={entry.href} className="font-serif font-black text-xl text-stone-800 hover:text-red-700 transition-colors">
            {entry.category}
          </Link>
          <span className="font-serif text-base text-stone-500">{syllabify(entry.category)}</span>
        </div>
      )}

      {entry.senses.length > 0 && (
        <ol className="space-y-1.5">
          {entry.senses.map((sense, i) => (
            <li key={i} className="font-serif text-lg text-stone-800 leading-snug pl-6 -indent-6">
              <span className="font-bold text-stone-500 mr-1">{i + 1}.</span>
              <span className="italic text-red-700/80 mr-1.5 text-base">{sense.type}</span>
              {renderFormattedText(sense.text)}
            </li>
          ))}
        </ol>
      )}

      {entry.crossRefs.length > 0 && (
        <div className={`font-serif text-base text-stone-600 flex flex-wrap gap-x-4 ${entry.senses.length > 0 ? 'mt-3 pt-2 border-t border-stone-100' : ''}`}>
          {entry.crossRefs.map((ref) => (
            <Link key={ref.id} to={`/gramatica/${encodeURIComponent(ref.id)}`} className="py-1.5 hover:text-red-700 transition-colors">
              <span className="italic text-stone-500 mr-1">V.</span>
              {ref.title}
            </Link>
          ))}
        </div>
      )}
    </article>
  );
}

// The entries of one day, with the red margin rule beside them.
export const DayEntries = ({ entries }) => (
  <div className="relative border-l border-red-300/70 pl-3 sm:pl-5 flex flex-col gap-4">
    {entries.map((entry) => <DictionaryEntry key={entry.category || '-'} entry={entry} />)}
  </div>
);
