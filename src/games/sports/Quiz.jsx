import { useEffect, useRef, useState } from 'react';
import { slowness } from './speed';

const ACCENTS = ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü'];
const Typed = ({ accents, onAnswer }) => {
  const [text, setText] = useState('');
  const box = useRef(null);
  const add = (letter) => {
    const { selectionStart: from, selectionEnd: to } = box.current;
    setText(text.slice(0, from) + letter + text.slice(to));
    requestAnimationFrame(() => box.current?.setSelectionRange(from + 1, from + 1));
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onAnswer(text);
      }}
    >
      <input ref={box} autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-label="Tu respuesta" autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck="false" className="w-full rounded-xl border-[3px] border-[#2b1608] bg-white px-3 py-2.5 text-lg font-bold text-[#2b1608]" />
      <div className="my-2 grid grid-cols-7 gap-1.5">
        {/* Keeping the box focused keeps the place in the word. */}
        {ACCENTS.map((letter) => <button key={letter} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(letter)} className="sport-choice py-1.5 font-bold">{letter}</button>)}
      </div>
      {accents && <p className="m-0 mb-2 text-xs">En los verbos, los acentos cuentan.</p>}
      <button type="submit" disabled={!text.trim()} className="sport-go w-full disabled:opacity-50">Responder</button>
    </form>
  );
};

// Fills up while the student thinks. `text` turns how slow they are into words.
export const Speed = ({ question, label, text }) => {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const id = setInterval(() => setAt(slowness(performance.now() - start, question.level)), 200);
    return () => clearInterval(id);
  }, [question]);
  return (
    <div className="mb-2">
      <p className="m-0 mb-1 flex justify-between text-xs font-bold">
        <span>{label}</span>
        <span className="tabular-nums">{text(at)}</span>
      </p>
      <div aria-hidden="true" className="h-3 overflow-hidden rounded-full border-2 border-[#2b1608] bg-white">
        <div className="sport-bar h-full origin-left" style={{ transform: `scaleX(${0.12 + at * 0.88})`, background: at < 0.4 ? '#22a35a' : at < 0.8 ? '#f59e0b' : '#dc2626' }} />
      </div>
    </div>
  );
};

export const Prompt = ({ question, tight = false }) => (
  <>
    <p className="m-0 text-xs font-bold">
      {question.ask}
      {question.again && <span className="ml-2 rounded-full bg-amber-300 px-2 py-0.5">Otra oportunidad</span>}
    </p>
    <p className={`font-black leading-snug ${tight ? 'my-1 sm:my-2' : 'my-2'} ${question.long ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'}`}>{question.prompt}</p>
  </>
);

// Four choices, or a box to type in.
export const Answers = ({ question, onAnswer }) =>
  question.options ? (
    <div className={`grid gap-2 sm:grid-cols-2 lg:grid-cols-1 ${question.options.every((o) => o.length <= 17) ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {question.options.map((option, i) => (
        <button key={option} type="button" data-key={i + 1} onClick={() => onAnswer(option)} className="sport-choice flex items-center gap-2 px-3 py-2 text-left font-bold">
          <span aria-hidden="true" className="hidden w-4 text-xs opacity-60 sm:inline">{i + 1}</span>
          <span className="min-w-0 break-words leading-tight">{option}</span>
        </button>
      ))}
    </div>
  ) : (
    <Typed key={question.id} accents={question.accents} onAnswer={onAnswer} />
  );

export const Review = ({ items }) => (
  <ul className="m-0 list-none space-y-1 p-0">
    {items.map(({ spanish, english }) => (
      <li key={spanish} className="text-sm leading-snug"><b>{spanish}</b> · {english}</li>
    ))}
  </ul>
);
