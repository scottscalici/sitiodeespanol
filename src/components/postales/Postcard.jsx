import { useState } from 'react';
import { countryColors, mainCountry } from '../../utils/countries';
import { pictureOf } from '../../utils/bundles';
import { extraLabel } from '../../utils/postales';
import Postmark from './Postmark';

const STYLES = `
.postcard { perspective: 1600px; }
.postcard-turn { display: grid; transform-style: preserve-3d; transition: transform .7s cubic-bezier(.4,.1,.2,1); }
.postcard-turn[data-back="true"] { transform: rotateY(180deg); }
.postcard-face { grid-area: 1 / 1; backface-visibility: hidden; -webkit-backface-visibility: hidden; min-width: 0; }
.postcard-face:last-child { transform: rotateY(180deg); }
@media (prefers-reduced-motion: reduce) { .postcard-turn { transition: none; } }
`;
const FACE = 'postcard-face rounded-lg bg-[#fdfbf5] text-left text-stone-900 shadow-xl';

// A small postage stamp made from the card's own picture.
const Postage = ({ item, colors }) => (
  <div className="relative w-[4.75rem] shrink-0 bg-white p-1.5 shadow-sm" style={{ outline: '3px dotted #d6cfbf', outlineOffset: '-2px' }}>
    <img src={pictureOf(item)} alt="" loading="lazy" className="block w-full h-16 object-cover" />
    <span aria-hidden="true" className="mt-1 flex h-1.5">{colors.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>
  </div>
);

// The Destacado as a postcard. It starts picture side up; turning it over the
// first time is what marks it as read (`onRead`), and stamps it.
export default function Postcard({ item, fecha, read, onRead, accent, children }) {
  const [back, setBack] = useState(false);
  const [justRead, setJustRead] = useState(false);
  const place = item.location || item.tag || '';
  const country = mainCountry(place);
  const colors = countryColors(place) || ['#64748b', '#e2e8f0', '#64748b'];
  const title = item.titulo || country;
  const spanish = item.content?.spanish || item.body_es;
  const english = item.content?.english || item.body_en;
  const word = item.word_of_the_day || {};
  const wordEs = word.word || item.word;
  const sample = word.sample_sentence || item.example_es;

  const turn = () => {
    if (!back && !read) {
      setJustRead(true);
      onRead?.();
    }
    setBack(!back);
  };

  return (
    <article className="postcard">
      <style>{STYLES}</style>
      <div className="postcard-turn" data-back={back}>
        <div className={`${FACE} p-3 sm:p-4 flex flex-col`} inert={back}>
          <button type="button" onClick={turn} aria-label={`Voltear la postal: ${title}`} className="relative block w-full flex-1 min-h-56 sm:min-h-72 overflow-hidden rounded bg-stone-200 cursor-pointer">
            {pictureOf(item) && <img src={pictureOf(item)} alt={title} className="absolute inset-0 w-full h-full object-cover object-[50%_15%]" />}
            {read && !(justRead && back) && <Postmark place={place} fecha={fecha} className="absolute right-2 top-2 w-32 rounded-full bg-white/75" />}
          </button>
          <div className="pt-3 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <h3 className="m-0 text-2xl sm:text-3xl font-black leading-tight tracking-tight break-words">{title}</h3>
              <p className="text-stone-600 font-bold">{country}</p>
            </div>
            <span aria-hidden="true" className="mb-1.5 flex h-5 w-14 shrink-0 ring-1 ring-black/15">{colors.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>
          </div>
        </div>

        <div className={`${FACE} overflow-hidden`} inert={!back}>
          <div aria-hidden="true" className="h-2.5" style={{ background: `repeating-linear-gradient(115deg, ${accent || '#b91c1c'} 0 16px, #fdfbf5 16px 26px, #1e3a8a 26px 42px, #fdfbf5 42px 52px)` }} />
          <div className="p-5 sm:p-7">
            <div className="flex items-start justify-between gap-3 mb-8 sm:mb-4">
              <div>
                <p className="text-sm font-bold text-stone-500">{(item.extra ? extraLabel(item.extra) : item.header || 'Destacado del día').toLowerCase().replace(/^([¿¡]?)(\p{L})/u, (m, mark, letter) => mark + letter.toUpperCase())}</p>
                <h3 className="m-0 text-xl sm:text-2xl font-black leading-tight">{title}</h3>
              </div>
              <div className="relative">
                <Postage item={item} colors={colors} />
                {(read || justRead) && <Postmark place={place} fecha={fecha} landing={justRead} className="absolute -left-6 top-14 w-28 sm:-left-20 sm:top-3 sm:w-36" />}
              </div>
            </div>
            {spanish && <p className="text-lg sm:text-xl font-semibold leading-relaxed">{spanish}</p>}
            {english && <p className="mt-2! text-stone-600 leading-relaxed">{english}</p>}
            {wordEs && (
              <div className="mt-5 border-t-2 border-dashed border-stone-300 pt-4">
                <p className="text-sm font-bold text-stone-500">Palabra del día</p>
                <p className="text-xl font-black">
                  {wordEs} <span className="font-normal text-stone-600">{word.translation || item.word_en}</span>
                </p>
                {sample && <p className="mt-1! leading-relaxed">{sample}</p>}
                {sample && <p className="text-stone-600 leading-relaxed">{word.sentence_translation || item.example_en}</p>}
              </div>
            )}
            {item.image_credit && <p className="mt-5! text-xs text-stone-500">Foto: {item.image_credit}</p>}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={turn} className="rounded-lg bg-stone-900 px-5 py-3 font-bold text-white ring-1 ring-white/40 hover:bg-stone-700">
          {back ? 'Ver la foto' : 'Voltear la postal'}
        </button>
        {children}
      </div>
    </article>
  );
}
