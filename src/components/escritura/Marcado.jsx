import { PUNTOS, sentencesIn } from '../../utils/escritura';

// A text with the teacher's notes: each one is a number at the end of its sentence.
// With `onPick`, the sentences are buttons and the teacher chooses where the note goes.
export default function Marcado({ texto, notas = [], picked, onPick }) {
  const at = new Map(notas.map((n, k) => [n.i, k + 1]));
  return (
    <div className="font-serif text-lg leading-loose whitespace-pre-wrap break-words text-stone-900">
      {sentencesIn(texto).map((s, i) => {
        const n = at.get(i);
        const words = s.trimEnd();
        const look = `${n ? 'bg-[#ffe9a8]' : ''} ${picked === i ? 'outline-2 outline-[#a3231b]' : ''}`;
        const mark = n && <sup className="ml-0.5 rounded-full bg-[#a3231b] px-1.5 font-sans text-xs font-bold text-white">{n}</sup>;
        if (!words) return <span key={i}>{s}</span>;
        return (
          <span key={i}>
            {onPick ? (
              <span role="button" tabIndex={0} onClick={() => onPick(i, words.trim())} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(i, words.trim()); } }} className={`cursor-pointer rounded-sm hover:bg-[#fff3cc] ${look}`}>{words}{mark}</span>
            ) : (
              <span className={`rounded-sm ${look}`}>{words}{mark}</span>
            )}
            {s.slice(words.length)}
          </span>
        );
      })}
    </div>
  );
}

// What the teacher said, for the student.
export function Devolucion({ entrega, revision }) {
  if (!revision) return null;
  const old = revision.fecha < entrega.fecha;
  const points = PUNTOS.filter((p) => revision.puntos?.[p.id] != null);
  return (
    <section aria-labelledby="devolucion" className="rounded-2xl bg-white p-5 shadow-lg sm:p-7">
      <h2 id="devolucion" className="text-2xl! font-black! text-stone-900! m-0!">{old ? 'Lo que dijo tu profe de la versión anterior' : 'Lo que dice tu profe'}</h2>
      {revision.comentario && <p className="mt-2! max-w-prose text-lg whitespace-pre-wrap">{revision.comentario}</p>}
      {points.length > 0 && (
        <p className="mt-2! text-lg">{points.map((p) => `${p.nombre}: ${revision.puntos[p.id]} de ${p.max}`).join('. ')}.</p>
      )}
      {!old && revision.notas?.length > 0 && <div className="mt-4 border-t border-stone-200 pt-4"><Marcado texto={entrega.texto} notas={revision.notas} /></div>}
      {revision.notas?.length > 0 && (
        <ol className="mt-4 mb-0 list-none space-y-2 p-0">
          {revision.notas.map((n, k) => (
            <li key={k} className="flex gap-3"><b className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#a3231b] text-sm text-white">{k + 1}</b><span className="min-w-0 break-words">{old && <i className="block text-stone-600">«{n.frase}»</i>}{n.nota}</span></li>
          ))}
        </ol>
      )}
    </section>
  );
}
